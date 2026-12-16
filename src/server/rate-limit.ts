import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() ?? "unknown";
}

export async function enforceRateLimit({
  request,
  scope,
  identifier,
  limit,
  windowSeconds,
}: {
  request: Request;
  scope: string;
  identifier?: string;
  limit: number;
  windowSeconds: number;
}): Promise<NextResponse | null> {
  try {
    const ip = getClientIp(request);
    const raw = identifier ? `${identifier.toLowerCase()}|${ip}` : ip;
    const digest = createHash("sha256").update(raw).digest("hex");
    const key = `${scope}:${digest}`;
    const rows = await db.execute<{ count: number }>(sql`
      INSERT INTO "nuvtra_rate_limit" ("key", "count", "window_start")
      VALUES (${key}, 1, CURRENT_TIMESTAMP)
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE
          WHEN "nuvtra_rate_limit"."window_start" < CURRENT_TIMESTAMP - (${windowSeconds}::int * INTERVAL '1 second')
          THEN 1
          ELSE "nuvtra_rate_limit"."count" + 1
        END,
        "window_start" = CASE
          WHEN "nuvtra_rate_limit"."window_start" < CURRENT_TIMESTAMP - (${windowSeconds}::int * INTERVAL '1 second')
          THEN CURRENT_TIMESTAMP
          ELSE "nuvtra_rate_limit"."window_start"
        END
      RETURNING "count"
    `);
    const count = Number(Array.from(rows)[0]?.count ?? 0);
    if (count > limit) {
      return NextResponse.json(
        { error: "Prea multe încercări. Încearcă din nou mai târziu." },
        {
          status: 429,
          headers: { "Retry-After": String(windowSeconds) },
        },
      );
    }
    return null;
  } catch (error) {
    console.error("Rate limit check failed:", error);
    // Fail closed for protected mutation endpoints if the limiter is unavailable.
    return NextResponse.json(
      { error: "Serviciul de limitare este indisponibil." },
      { status: 503 },
    );
  }
}
