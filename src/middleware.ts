import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

const PUBLIC_PATHS = [
  "/",
  "/sign-in",
  "/sign-up",
  "/feed",
  "/search",
  "/robots.txt",
  "/sitemap.xml",
];

function isPublicPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (PUBLIC_PATHS.includes(normalized)) return true;
  // Guests can browse posts and profiles read-only; other app areas require auth.
  if (normalized.startsWith("/post/")) return true;
  if (/^\/user\/[^/]+$/.test(normalized)) return true;
  return false;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = getSessionCookie(request);

  const isAuthPage = pathname === "/sign-in" || pathname === "/sign-up";

  // API routes perform their own session validation. For mutating requests,
  // enforce same-origin CSRF checks at the edge.
  if (pathname.startsWith("/api")) {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
      if (request.headers.get("sec-fetch-site") === "cross-site") {
        return NextResponse.json(
          { error: "Cross-site request rejected" },
          { status: 403 },
        );
      }
      const origin = request.headers.get("origin");
      if (origin) {
        try {
          const forwardedHost = request.headers
            .get("x-forwarded-host")
            ?.split(",")[0]
            ?.trim();
          const expectedHost =
            forwardedHost ??
            request.headers.get("host") ??
            request.nextUrl.host;
          if (new URL(origin).host !== expectedHost) {
            return NextResponse.json(
              { error: "Invalid origin" },
              { status: 403 },
            );
          }
        } catch {
          return NextResponse.json(
            { error: "Invalid origin" },
            { status: 403 },
          );
        }
      }
    }
    return NextResponse.next();
  }

  if (!sessionCookie && !isPublicPath(pathname)) {
    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(signInUrl);
  }

  if (sessionCookie && isAuthPage) {
    return NextResponse.redirect(new URL("/feed", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Skip Next.js internals and all static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|json|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
