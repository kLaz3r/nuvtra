import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { middleware } from "~/middleware";

describe("middleware route protection", () => {
  it("redirects unauthenticated visitors from private routes to sign-in", () => {
    for (const path of ["/settings", "/creator", "/messages", "/saved", "/admin"]) {
      const response = middleware(new NextRequest(`http://localhost:3000${path}`));
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toContain("/sign-in");
    }
  });

  it("allows guests to browse public read-only routes", () => {
    for (const path of [
      "/feed",
      "/search",
      "/post/post-123",
      "/user/user-123",
      "/user/user-123/followers",
    ]) {
      const response = middleware(new NextRequest(`http://localhost:3000${path}`));
      if (path.endsWith("/followers")) {
        expect(response.status).toBe(307);
      } else {
        expect(response.status).toBe(200);
      }
    }
  });

  it("allows public auth pages", () => {
    const response = middleware(
      new NextRequest("http://localhost:3000/sign-in"),
    );
    expect(response.status).toBe(200);
  });

  it("allows robots.txt and sitemap.xml for crawlers", () => {
    const robots = middleware(new NextRequest("http://localhost:3000/robots.txt"));
    const sitemap = middleware(new NextRequest("http://localhost:3000/sitemap.xml"));
    expect(robots.status).toBe(200);
    expect(sitemap.status).toBe(200);
  });

  it("does not block API routes so handlers can return proper 401s", () => {
    const response = middleware(
      new NextRequest("http://localhost:3000/api/posts/get"),
    );
    expect(response.status).toBe(200);
  });

  it("rejects cross-site mutating requests with 403", () => {
    const response = middleware(
      new NextRequest("http://localhost:3000/api/posts/create", {
        method: "POST",
        headers: {
          origin: "https://evil.example",
          "sec-fetch-site": "cross-site",
        },
      }),
    );
    expect(response.status).toBe(403);
  });

  it("allows same-origin mutating requests through", () => {
    const response = middleware(
      new NextRequest("http://localhost:3000/api/posts/create", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "sec-fetch-site": "same-origin",
        },
      }),
    );
    expect(response.status).toBe(200);
  });
});
