"use client";

import { type HTMLAttributes, forwardRef } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hover?: boolean;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ hover = false, className = "", children, ...props }, ref) => {
    const base =
      "bg-arena-surface border border-arena-border rounded-xl p-6";
    const hoverClass = hover
      ? "transition-all duration-200 hover:border-accent-blue hover:shadow-glow-sm cursor-pointer"
      : "";

    return (
      <div
        ref={ref}
        className={`${base} ${hoverClass} ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = "Card";
