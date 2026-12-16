"use client";

import { usePathname } from "next/navigation";
import * as React from "react";

import { NavbarWrapper } from "~/components/NavbarWrapper";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hideNav =
    pathname === "/" || pathname === "/sign-in" || pathname === "/sign-up";

  return (
    <>
      <NavbarWrapper />
      <div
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
