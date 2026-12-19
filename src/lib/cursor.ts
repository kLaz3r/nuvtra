import { createHmac, timingSafeEqual } from "node:crypto";

const CURSOR_SECRET =
  process.env.BETTER_AUTH_SECRET ?? "nuvtra-development-cursor-secret";

function signPayload(payload: string): string {
  return createHmac("sha256", CURSOR_SECRET)
    .update(payload)
    .digest("base64url");
}

export function encodeCursor(
  payload: Record<string, string | number | boolean | null>,
) {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  return `${encoded}.${signPayload(encoded)}`;
}

export function decodeCursor<T extends Record<string, unknown>>(
  cursor: string | null,
): T | null {
  if (!cursor) return null;
  const [encoded, signature, ...rest] = cursor.split(".");
  if (!encoded || !signature || rest.length > 0) return null;
  const expected = signPayload(encoded);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    );
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

export function parseLimit(
  value: string | null,
  fallback = 10,
  max = 30,
): number {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}
