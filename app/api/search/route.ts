import crypto from "node:crypto";
import https from "node:https";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

interface SearchRouteBody {
  wsUrl?: string;
  idToken?: string;
  payload?: Record<string, unknown>;
}

interface ProbeLog {
  timestamp: string;
  direction: "sent" | "received" | "system" | "error";
  content: string;
}

function nowTime(): string {
  return new Date().toLocaleTimeString();
}

function encodeClientTextFrame(text: string): Buffer {
  const payload = Buffer.from(text, "utf8");
  const len = payload.length;
  const mask = crypto.randomBytes(4);

  let header: Buffer;
  if (len <= 125) {
    header = Buffer.alloc(2);
    header[0] = 0x81;
    header[1] = 0x80 | len;
  } else if (len <= 65535) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }

  const masked = Buffer.alloc(len);
  for (let i = 0; i < len; i++) {
    masked[i] = payload[i] ^ mask[i % 4];
  }

  return Buffer.concat([header, mask, masked]);
}

function encodeClientControlFrame(opcode: number, data: Buffer = Buffer.alloc(0)): Buffer {
  const len = Math.min(data.length, 125);
  const mask = crypto.randomBytes(4);
  const header = Buffer.from([0x80 | opcode, 0x80 | len]);
  const masked = Buffer.alloc(len);
  for (let i = 0; i < len; i++) {
    masked[i] = data[i] ^ mask[i % 4];
  }
  return Buffer.concat([header, mask, masked]);
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as SearchRouteBody;
    const rawBase = (
      body.wsUrl ||
      process.env.API_WSS_ENDPOINT ||
      "wss://pp-api.aiqs.link"
    )
      .trim()
      .replace(/\/$/, "");

    const targetWsUrl = rawBase.endsWith("/message") ? rawBase : `${rawBase}/message`;
    const idToken = (body.idToken || "").trim();

    if (!idToken) {
      return NextResponse.json({
        ok: false,
        error: "IdToken missing. Pehle Step 1 mein Generate IdToken click karein.",
        logs: [],
        packets: [],
      });
    }

    const payloadClone = structuredClone(body.payload || {}) as Record<string, unknown>;
    if (typeof payloadClone.request === "object" && payloadClone.request !== null) {
      const reqObj = payloadClone.request as Record<string, unknown>;
      if (!reqObj.token || reqObj.token === "{{IdToken}}") {
        reqObj.token = idToken;
      }
    }

    const payloadStr = JSON.stringify(payloadClone, null, 2);
    const logs: ProbeLog[] = [];
    const packets: Array<Record<string, unknown>> = [];

    return await new Promise<NextResponse>((resolve) => {
      let settled = false;
      let expectedSuppliers = 0;
      const supplierPages = new Map<number, { total: number; seen: Set<number> }>();
      let idleTimer: ReturnType<typeof setTimeout> | null = null;
      let activeSocket: import("node:net").Socket | null = null;

      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        if (idleTimer) clearTimeout(idleTimer);
        clearTimeout(hardTimer);
        if (activeSocket && !activeSocket.destroyed) {
          try {
            activeSocket.write(encodeClientControlFrame(0x8, Buffer.from([0x03, 0xe8])));
            activeSocket.end();
          } catch {
            activeSocket.destroy();
          }
        }
        resolve(
          NextResponse.json({
            ok,
            strategyUsed: "WSS /message + Bearer Header",
            logs,
            packets,
          })
        );
      };

      // Max 35 seconds total for all suppliers to respond
      const hardTimer = setTimeout(() => {
        logs.push({
          timestamp: nowTime(),
          direction: "system",
          content: "35s search window completed — closing WebSocket.",
        });
        finish(packets.length > 0);
      }, 35000);

      // Wait up to 10 seconds after each incoming chunk for remaining suppliers
      const resetIdleTimer = (waitMs = 10000) => {
        if (idleTimer) clearTimeout(idleTimer);
        idleTimer = setTimeout(() => {
          logs.push({
            timestamp: nowTime(),
            direction: "system",
            content: `No new supplier packets for ${waitMs / 1000}s — closing connection.`,
          });
          finish(packets.length > 0);
        }, waitMs);
      };

      let parsedUrl: URL;
      try {
        const normalized = targetWsUrl
          .replace(/^wss:\/\//i, "https://")
          .replace(/^ws:\/\//i, "http://");
        parsedUrl = new URL(normalized);
      } catch {
        logs.push({
          timestamp: nowTime(),
          direction: "error",
          content: `Invalid WebSocket URL: ${targetWsUrl}`,
        });
        finish(false);
        return;
      }

      const secKey = crypto.randomBytes(16).toString("base64");
      const requestPath = `${parsedUrl.pathname || "/message"}${parsedUrl.search || ""}`;

      logs.push({
        timestamp: nowTime(),
        direction: "system",
        content: `Connecting to ${targetWsUrl}...`,
      });

      const httpsReq = https.request({
        hostname: parsedUrl.hostname,
        port: parsedUrl.port ? Number(parsedUrl.port) : 443,
        path: requestPath,
        method: "GET",
        headers: {
          Host: parsedUrl.host,
          Connection: "Upgrade",
          Upgrade: "websocket",
          "Sec-WebSocket-Key": secKey,
          "Sec-WebSocket-Version": "13",
          Authorization: `Bearer ${idToken}`,
        },
      });

      httpsReq.on("response", (res) => {
        let bodyChunks = "";
        res.on("data", (chunk) => {
          bodyChunks += String(chunk);
        });
        res.on("end", () => {
          logs.push({
            timestamp: nowTime(),
            direction: "error",
            content: `Server rejected Upgrade with HTTP ${res.statusCode} ${
              res.statusMessage || ""
            }${bodyChunks ? `\nBody: ${bodyChunks}` : ""}`,
          });
          finish(false);
        });
      });

      httpsReq.on("upgrade", (_res, socket, head) => {
        activeSocket = socket;
        logs.push({
          timestamp: nowTime(),
          direction: "system",
          content: "Connected (HTTP 101). Sending FlightSearchRQ...",
        });

        socket.write(encodeClientTextFrame(payloadStr));
        logs.push({
          timestamp: nowTime(),
          direction: "sent",
          content: payloadStr,
        });

        // Initial wait of 15s for first supplier response
        resetIdleTimer(15000);

        let recvBuf = head && head.length > 0 ? Buffer.from(head) : Buffer.alloc(0);
        let fragmentedChunks: Buffer[] = [];

        const handleCompleteMessage = (rawText: string) => {
          try {
            const parsed = JSON.parse(rawText) as Record<string, unknown>;
            packets.push(parsed);
            logs.push({
              timestamp: nowTime(),
              direction: "received",
              content: JSON.stringify(parsed, null, 2),
            });

            const reqDetails = parsed.requestDetails as Record<string, unknown> | undefined;
            if (reqDetails?.count) {
              expectedSuppliers = Number(reqDetails.count) || 0;
              logs.push({
                timestamp: nowTime(),
                direction: "system",
                content: `${expectedSuppliers} airline suppliers triggered — waiting for results...`,
              });
              // Give suppliers 12s after requestDetails arrives
              resetIdleTimer(12000);
              return;
            }

            const resp = parsed.response as Record<string, unknown> | undefined;
            if (resp) {
              const supplierCode = Number(resp.supplierCode || 0);
              const content = (resp.content as Record<string, unknown>) || {};
              const totalPages = Number(content.totalPages || 1);
              const currentPage = Number(content.currentPage || 1);

              const tracker = supplierPages.get(supplierCode) || {
                total: totalPages,
                seen: new Set<number>(),
              };
              tracker.total = totalPages;
              tracker.seen.add(currentPage);
              supplierPages.set(supplierCode, tracker);

              if (
                expectedSuppliers > 0 &&
                supplierPages.size >= expectedSuppliers &&
                Array.from(supplierPages.values()).every((s) => s.seen.size >= s.total)
              ) {
                logs.push({
                  timestamp: nowTime(),
                  direction: "system",
                  content: `All ${expectedSuppliers} supplier(s) finished. Closing connection.`,
                });
                finish(true);
                return;
              }
            }

            resetIdleTimer(8000);
          } catch {
            logs.push({
              timestamp: nowTime(),
              direction: "received",
              content: rawText,
            });
            resetIdleTimer(8000);
          }
        };

        const processFrames = () => {
          while (recvBuf.length >= 2) {
            const byte0 = recvBuf[0];
            const byte1 = recvBuf[1];
            const fin = (byte0 & 0x80) !== 0;
            const opcode = byte0 & 0x0f;
            const isMasked = (byte1 & 0x80) !== 0;
            let payloadLen = byte1 & 0x7f;
            let offset = 2;

            if (payloadLen === 126) {
              if (recvBuf.length < 4) return;
              payloadLen = recvBuf.readUInt16BE(2);
              offset = 4;
            } else if (payloadLen === 127) {
              if (recvBuf.length < 10) return;
              payloadLen = Number(recvBuf.readBigUInt64BE(2));
              offset = 10;
            }

            const maskLen = isMasked ? 4 : 0;
            if (recvBuf.length < offset + maskLen + payloadLen) return;

            let framePayload = recvBuf.subarray(
              offset + maskLen,
              offset + maskLen + payloadLen
            );

            if (isMasked) {
              const maskKey = recvBuf.subarray(offset, offset + 4);
              const unmasked = Buffer.alloc(payloadLen);
              for (let i = 0; i < payloadLen; i++) {
                unmasked[i] = framePayload[i] ^ maskKey[i % 4];
              }
              framePayload = unmasked;
            }

            recvBuf = recvBuf.subarray(offset + maskLen + payloadLen);

            if (opcode === 0x1 || opcode === 0x0) {
              fragmentedChunks.push(Buffer.from(framePayload));
              if (fin) {
                const fullText = Buffer.concat(fragmentedChunks).toString("utf8");
                fragmentedChunks = [];
                handleCompleteMessage(fullText);
              }
            } else if (opcode === 0x9) {
              socket.write(encodeClientControlFrame(0xa, framePayload));
            } else if (opcode === 0x8) {
              const closeCode =
                framePayload.length >= 2 ? framePayload.readUInt16BE(0) : 1005;
              const closeReason =
                framePayload.length > 2 ? framePayload.subarray(2).toString("utf8") : "";
              logs.push({
                timestamp: nowTime(),
                direction: "system",
                content: `Server closed socket (Code: ${closeCode}${
                  closeReason ? `, Reason: ${closeReason}` : ""
                })`,
              });
              finish(packets.length > 0);
              return;
            }
          }
        };

        if (recvBuf.length > 0) processFrames();

        socket.on("data", (chunk: Buffer) => {
          recvBuf = Buffer.concat([recvBuf, chunk]);
          processFrames();
        });

        socket.on("error", (err) => {
          logs.push({
            timestamp: nowTime(),
            direction: "error",
            content: `Socket error: ${err.message}`,
          });
          finish(packets.length > 0);
        });

        socket.on("close", () => {
          finish(packets.length > 0);
        });
      });

      httpsReq.on("error", (err) => {
        logs.push({
          timestamp: nowTime(),
          direction: "error",
          content: `Request error: ${err.message}`,
        });
        finish(false);
      });

      httpsReq.end();
    });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      error: error instanceof Error ? error.message : "Search route failed",
      logs: [],
      packets: [],
    });
  }
}