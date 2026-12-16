import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse } from "next/server";
import { auth } from "~/server/auth";
import { enforceRateLimit } from "~/server/rate-limit";

const handlers = toNextJsHandler(auth);

async function sanitizeAuthResponse(response: Response): Promise<Response> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return response;
  }
  const text = await response.text();
  try {
    const data = JSON.parse(text) as unknown;
    if (data && typeof data === "object" && !Array.isArray(data)) {
      const record = data as Record<string, unknown>;
      delete record.token;
      if (
        record.session &&
        typeof record.session === "object" &&
        !Array.isArray(record.session)
      ) {
        delete (record.session as Record<string, unknown>).token;
      }
    }
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    const setCookies =
      typeof headers.getSetCookie === "function"
        ? headers.getSetCookie()
        : [];
    headers.delete("set-cookie");
    const out = new NextResponse(JSON.stringify(data), {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
    for (const cookie of setCookies) {
      out.headers.append("set-cookie", cookie);
    }
    return out;
  } catch {
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    return new NextResponse(text, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
}

export async function GET(request: Request): Promise<Response> {
  return sanitizeAuthResponse(await handlers.GET(request));
}

export async function POST(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path.endsWith("/sign-in/email") || path.endsWith("/sign-up/email")) {
    let email: string | undefined;
    try {
      const cloned = request.clone();
      const body = (await cloned.json()) as { email?: unknown };
      if (typeof body.email === "string" && body.email.trim() !== "") {
        email = body.email.trim().toLowerCase();
      }
    } catch {
      // Let Better Auth handle malformed JSON.
    }
    const isSignIn = path.endsWith("/sign-in/email");
    const scope = isSignIn ? "auth:sign-in" : "auth:sign-up";
    const limited = await enforceRateLimit({
      request,
      scope,
      identifier: email ?? `${url.pathname}`,
      limit: isSignIn ? 20 : 10,
      windowSeconds: isSignIn ? 900 : 3600,
    });
    if (limited) return limited;
    // IP-only bucket prevents bypassing the per-handle limit by rotating handles.
    const ipLimited = await enforceRateLimit({
      request,
      scope: `${scope}:ip`,
      limit: isSignIn ? 60 : 20,
      windowSeconds: isSignIn ? 900 : 3600,
    });
    if (ipLimited) return ipLimited;
  }
  return sanitizeAuthResponse(await handlers.POST(request));
}
