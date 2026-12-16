import { describe, expect, it } from "vitest";
import { decodeCursor, encodeCursor, parseLimit } from "~/lib/cursor";

describe("cursor helpers", () => {
  it("round-trips cursor payloads", () => {
    const cursor = encodeCursor({ timestamp: "2026-01-01T00:00:00.000Z", id: "abc" });
    expect(decodeCursor(cursor)).toEqual({
      timestamp: "2026-01-01T00:00:00.000Z",
      id: "abc",
    });
  });

  it("returns null for malformed cursors", () => {
    expect(decodeCursor("not-valid-base64")).toBeNull();
    expect(decodeCursor(encodeCursor(["not-an-object"] as never))).toBeNull();
  });

  it("clamps limits to a safe range", () => {
    expect(parseLimit(null, 10, 30)).toBe(10);
    expect(parseLimit("0", 10, 30)).toBe(10);
    expect(parseLimit("500", 10, 30)).toBe(30);
    expect(parseLimit("15", 10, 30)).toBe(15);
  });
});
