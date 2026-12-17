import type { MetadataRoute } from "next";
import { getSiteUrl } from "~/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      // Only the public entry/auth pages are crawlable; app content requires auth.
      allow: ["/$", "/sign-in", "/sign-up"],
      disallow: "/",
    },
    sitemap: `${getSiteUrl()}/sitemap.xml`,
  };
}
