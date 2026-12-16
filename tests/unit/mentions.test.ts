import { describe, expect, it } from "vitest";
import { extractMentions } from "~/lib/mentions";

describe("extractMentions", () => {
  it("extracts lowercase unique usernames", () => {
    expect(extractMentions("Hi @Alice and @bob, cc @alice")).toEqual([
      "alice",
      "bob",
    ]);
  });

  it("ignores email addresses and plain text", () => {
    expect(extractMentions("contact me at test@example.com")).toEqual([]);
    expect(extractMentions("no mentions here")).toEqual([]);
  });
});
