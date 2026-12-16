import { describe, expect, it } from "vitest";
import { extractHashtags } from "~/lib/hashtags";

describe("extractHashtags", () => {
  it("extracts lowercase unique hashtags", () => {
    expect(
      extractHashtags("Hello #Travel and #food, again #travel #Food"),
    ).toEqual(["travel", "food"]);
  });

  it("returns an empty array when there are no hashtags", () => {
    expect(extractHashtags("plain post without tags")).toEqual([]);
  });
});
