import { NextResponse } from "next/server";

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const json = Buffer.from(padded, "base64").toString("utf-8");
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function POST() {
  const baseAuthUrl = (
    process.env.API_AUTH_ENDPOINT || "https://pp-auth-api.aiqs.link/auth/cognito"
  ).replace(/\/$/, "");

  const loginUrl = baseAuthUrl.endsWith("/client/user/signin/initiate")
    ? baseAuthUrl
    : `${baseAuthUrl}/client/user/signin/initiate`;

  const clientId = process.env.API_CLIENT_ID || "6tvsrg4go69ktu9f4369tvmvi8";
  const username = process.env.API_USERNAME || "apidev@gmail.com";
  const password = process.env.API_PASSWORD || "1Qaz2Wsx!@2026";

  const startTime = Date.now();

  try {
    const response = await fetch(loginUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        clientId,
        authFlow: "USER_PASSWORD_AUTH",
        authParameters: {
          USERNAME: username,
          PASSWORD: password,
        },
      }),
      cache: "no-store",
    });

    const durationMs = Date.now() - startTime;
    const rawText = await response.text();

    let parsedData: Record<string, unknown> = {};
    try {
      parsedData = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    } catch {
      parsedData = { rawText };
    }

    const dataObj =
      typeof parsedData.data === "object" && parsedData.data !== null
        ? (parsedData.data as Record<string, unknown>)
        : {};

    const authResult =
      typeof dataObj.authenticationResult === "object" &&
      dataObj.authenticationResult !== null
        ? (dataObj.authenticationResult as Record<string, unknown>)
        : {};

    const idToken =
      (authResult.idToken as string) ||
      (dataObj.id_token as string) ||
      (parsedData.idToken as string) ||
      "";

    const accessToken =
      (authResult.accessToken as string) ||
      (dataObj.access_token as string) ||
      (parsedData.accessToken as string) ||
      "";

    const claims = idToken ? decodeJwtPayload(idToken) : null;

    return NextResponse.json({
      ok: response.ok && Boolean(idToken),
      status: response.status,
      durationMs,
      endpoint: loginUrl,
      idToken,
      accessToken,
      expiresIn: authResult.expiresIn || 3600,
      agencyCode: (claims?.["custom:creatednode"] as string) || "",
      email: (claims?.email as string) || username,
      data: parsedData,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Auth request failed";
    return NextResponse.json({
      ok: false,
      status: 500,
      durationMs: Date.now() - startTime,
      endpoint: loginUrl,
      idToken: "",
      accessToken: "",
      error: message,
    });
  }
}