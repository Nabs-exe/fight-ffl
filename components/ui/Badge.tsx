"use client";

import type { HTMLAttributes } from "react";

type BadgeVariant =
  | "live"
  | "upcoming"
  | "ended"
  | "default"
  | "amber"
  | "blue"
  | "green"
  | "red";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantStyles: Record<BadgeVariant, string> = {
  live: "bg-red-500/20 text-red-400 border border-red-500/30",
  upcoming: "bg-accent-blue/20 text-brand-blue-light border border-accent-blue/30",
  ended: "bg-arena-border/50 text-arena-muted border border-arena-border",
  default: "bg-arena-border/50 text-arena-text border border-arena-border",
  amber: "bg-accent-amber/20 text-accent-amber border border-accent-amber/30",
  blue: "bg-accent-blue/20 text-brand-blue-light border border-accent-blue/30",
  green: "bg-green-500/20 text-green-400 border border-green-500/30",
  red: "bg-red-500/20 text-red-400 border border-red-500/30",
};

export function Badge({
  variant = "default",
  className = "",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
