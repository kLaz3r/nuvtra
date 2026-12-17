/**
 * Resolve the public base URL for metadata routes (robots.txt, sitemap.xml).
 * Prefers an explicit configured URL, then Vercel's deployment URLs, then
 * localhost for development.
 */
export function getSiteUrl(): string {
  const raw =
    process.env.BETTER_AUTH_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000");
  return raw.replace(/\/+$/, "");
}
