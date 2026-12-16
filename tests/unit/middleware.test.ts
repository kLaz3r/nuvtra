import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { middleware } from "~/middleware";

describe("middleware route protection", () => {
  it("redirects unauthenticated visitors from private routes to sign-in", () => {
    const response = middleware(new NextRequest("http://localhost:3000/feed"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/sign-in");
  });

  it("allows public auth pages", () => {
    const response = middleware(
      new NextRequest("http://localhost:3000/sign-in"),
    );
    expect(response.status).toBe(200);
  });

  it("does not block API routes so handlers can return proper 401s", () => {
    const response = middleware(
      new NextRequest("http://localhost:3000/api/posts/get"),
    );
    expect(response.status).toBe(200);
  });
});
