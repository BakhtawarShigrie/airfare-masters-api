import { NextRequest, NextResponse } from "next/server";

interface RestProxyBody {
  path?: string;
  method?: string;
  token?: string;
  payload?: unknown;
}

export async function POST(req: NextRequest) {
  const baseUrl = (process.env.API_REST_ENDPOINT || "https://pp-api.aiqs.link").replace(
    /\/$/,
    ""
  );
  const startTime = Date.now();

  try {
    const body = (await req.json()) as RestProxyBody;
    const rawPath = (body.path || "/api/air/validate").trim();
    const normalizedPath = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const method = (body.method || "POST").toUpperCase();
    const token = (body.token || "").trim();

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };

    if (token) {
      headers["Authorization"] = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
    }

    const fetchOptions: RequestInit = {
      method,
      headers,
      cache: "no-store",
    };

    if (method !== "GET" && method !== "HEAD" && body.payload !== undefined) {
      fetchOptions.body =
        typeof body.payload === "string" ? body.payload : JSON.stringify(body.payload);
    }

    const response = await fetch(`${baseUrl}${normalizedPath}`, fetchOptions);
    const durationMs = Date.now() - startTime;
    const rawText = await response.text();

    let parsedData: unknown = rawText;
    try {
      parsedData = rawText ? JSON.parse(rawText) : {};
    } catch {
      parsedData = rawText;
    }

    return NextResponse.json({
      ok: response.ok,
      status: response.status,
      durationMs,
      targetUrl: `${baseUrl}${normalizedPath}`,
      data: parsedData,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "REST request failed";
    return NextResponse.json({
      ok: false,
      status: 500,
      durationMs: Date.now() - startTime,
      error: message,
    });
  }
}