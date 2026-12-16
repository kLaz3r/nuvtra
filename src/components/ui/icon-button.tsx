import Link from "next/link";
import * as React from "react";

import { Tooltip } from "~/components/ui/tooltip";
import { cn } from "~/lib/utils";

type IconButtonVariant =
  | "primary"
  | "accent"
  | "outline"
  | "destructive"
  | "ghost";

type IconButtonSize = "sm" | "md" | "lg";

const variantStyles: Record<IconButtonVariant, string> = {
  primary: "bg-primary text-background hover:bg-primary/80",
  accent: "bg-accent text-background hover:brightness-110",
  outline:
    "border border-primary/60 text-primary hover:bg-primary/10",
  destructive:
    "border border-red-500/60 text-red-400 hover:bg-red-500/10",
  ghost: "text-text-muted hover:bg-primary/10 hover:text-text",
};

const sizeStyles: Record<IconButtonSize, string> = {
  sm: "h-7 w-7 [&_svg]:h-4 [&_svg]:w-4",
  md: "h-9 w-9 [&_svg]:h-5 [&_svg]:w-5",
  lg: "h-11 w-11 [&_svg]:h-6 [&_svg]:w-6",
};

const baseStyles =
  "inline-flex shrink-0 items-center justify-center rounded-md font-semibold transition-all duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-50";

type TooltipSide = "top" | "bottom" | "left";

export function IconButton({
  label,
  variant = "outline",
  size = "md",
  tooltipSide = "bottom",
  className,
  wrapperClassName,
  type = "button",
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  tooltipSide?: TooltipSide;
  wrapperClassName?: string;
}) {
  return (
    <Tooltip label={label} side={tooltipSide} className={wrapperClassName}>
      <button
        type={type}
        aria-label={label}
        className={cn(
          baseStyles,
          variantStyles[variant],
          sizeStyles[size],
          className,
        )}
        {...props}
      >
        {children}
      </button>
    </Tooltip>
  );
}

export function IconLink({
  href,
  label,
  variant = "outline",
  size = "md",
  tooltipSide = "bottom",
  className,
  wrapperClassName,
  children,
}: {
  href: string;
  label: string;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  tooltipSide?: TooltipSide;
  className?: string;
  wrapperClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <Tooltip label={label} side={tooltipSide} className={wrapperClassName}>
      <Link
        href={href}
        aria-label={label}
        className={cn(
          baseStyles,
          variantStyles[variant],
          sizeStyles[size],
          className,
        )}
      >
        {children}
      </Link>
    </Tooltip>
  );
}
