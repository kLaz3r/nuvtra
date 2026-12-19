"use client";

import { usePathname } from "next/navigation";
import * as React from "react";

import { NavbarWrapper } from "~/components/NavbarWrapper";
import { t } from "~/lib/i18n";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hideNav =
    pathname === "/" || pathname === "/sign-in" || pathname === "/sign-up";

  return (
    <>
      <a
        href="#main-content"
        className="sr-only z-[100] rounded-md bg-primary px-4 py-2 font-semibold text-background focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {t("a11y.skipToContent")}
      </a>
      <NavbarWrapper />
      <div
        id="main-content"
        className={
          hideNav
            ? undefined
            : "pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0 lg:pr-20"
        }
      >
        {children}
      </div>
    </>
  );
}
