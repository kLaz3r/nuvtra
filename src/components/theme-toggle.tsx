"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import * as React from "react";

import { Tooltip } from "~/components/ui/tooltip";

export function ThemeToggle({
  tooltipSide = "bottom",
}: {
  tooltipSide?: "top" | "bottom" | "left";
} = {}) {
  const { theme, setTheme } = useTheme();

  return (
    <Tooltip label="Schimbă tema" side={tooltipSide}>
      <button
        type="button"
        onClick={() => setTheme(theme === "light" ? "dark" : "light")}
        className="relative rounded-md p-1 text-accent transition-transform duration-200 hover:rotate-12 hover:scale-110 active:scale-95"
        aria-label="Schimbă tema"
      >
        <span className="relative block h-6 w-6">
          <Sun className="h-6 w-6 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute inset-0 h-6 w-6 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
        </span>
      </button>
    </Tooltip>
  );
}
