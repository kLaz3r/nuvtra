import "~/styles/globals.css";

import { type Metadata, type Viewport } from "next";
import Script from "next/script";
import { AppShell } from "~/components/AppShell";
import { ServiceWorkerManager } from "~/components/ServiceWorkerManager";
import { ThemeProvider } from "~/components/theme-provider";

export const metadata: Metadata = {
  title: "NUVTRA",
  description: "Nuvtra | Legaturi fara limite",
  icons: [{ rel: "icon", url: "/favicon.ico" }],
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "NUVTRA",
  },
};

export const viewport: Viewport = {
  themeColor: "#05090a",
  width: "device-width",
  initialScale: 1,
};

const analyticsSrc = process.env.NEXT_PUBLIC_ANALYTICS_SRC;
const analyticsWebsiteId = process.env.NEXT_PUBLIC_ANALYTICS_WEBSITE_ID;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ro" suppressHydrationWarning>
      <head>
        <meta name="application-name" content="NUVTRA" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="default"
        />
        <meta name="apple-mobile-web-app-title" content="NUVTRA" />
        <meta name="format-detection" content="telephone=no" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="msapplication-TileColor" content="#05090a" />
        <meta name="msapplication-tap-highlight" content="no" />
        <link rel="apple-touch-icon" href="/icons/icon-192x192.png" />
        {analyticsSrc && analyticsWebsiteId && (
          <Script
            src={analyticsSrc}
            data-website-id={analyticsWebsiteId}
            strategy="afterInteractive"
          />
        )}
      </head>
      <body className="overflow-x-hidden bg-background text-text">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <AppShell>{children}</AppShell>
          <ServiceWorkerManager />
        </ThemeProvider>
      </body>
    </html>
  );
}
