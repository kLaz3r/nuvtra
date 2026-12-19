/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import "./src/env.js";

const extraMediaHosts = (process.env.ALLOWED_MEDIA_HOSTS ?? "")
  .split(",")
  .map((host) => host.trim().toLowerCase())
  .filter(Boolean);

/** @type {Array<{ protocol: "https"; hostname: string }>} */
const mediaRemotePatterns = [
  { protocol: "https", hostname: "github.com" },
  { protocol: "https", hostname: "raw.githubusercontent.com" },
  { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
  ...extraMediaHosts.flatMap((hostname) => {
    /** @type {Array<{ protocol: "https"; hostname: string }>} */
    const patterns = [{ protocol: "https", hostname }];
    if (!hostname.startsWith("*.")) {
      patterns.push({ protocol: "https", hostname: `*.${hostname}` });
    }
    return patterns;
  }),
];

const imagesAllowList = mediaRemotePatterns
  .map((pattern) => `https://${pattern.hostname}`)
  .join(" ");

const analyticsSrc = process.env.NEXT_PUBLIC_ANALYTICS_SRC ?? "";
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${analyticsSrc}`.trim(),
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${imagesAllowList}`,
  `connect-src 'self' ${analyticsSrc}`.trim(),
  "font-src 'self' data:",
  "media-src 'self' blob: https:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

/** @type {import("next").NextConfig} */
const config = {
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2678400,
    remotePatterns: mediaRemotePatterns,
  },
  // PWA configuration
  reactStrictMode: true,
  devIndicators: {
    appIsrStatus: false,
    buildActivity: false,
  },
  // Security headers and service worker cache policy
  headers: async () => {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
        ],
      },
    ];
  },
};

export default config;
