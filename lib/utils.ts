import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// ---------------------------------------------------------------------------
// Classname merger (Tailwind)
// ---------------------------------------------------------------------------

/**
 * Merges class names using clsx + tailwind-merge so that conflicting
 * Tailwind utilities are resolved correctly.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

// ---------------------------------------------------------------------------
// Invite code generation
// ---------------------------------------------------------------------------

const INVITE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I/1/O/0 to avoid confusion

/**
 * Generates a random 6-character alphanumeric invite code.
 */
export function generateInviteCode(length: number = 6): string {
  let code = "";
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  for (let i = 0; i < length; i++) {
    code += INVITE_CHARS[array[i] % INVITE_CHARS.length];
  }
  return code;
}

// ---------------------------------------------------------------------------
// Points formatting
// ---------------------------------------------------------------------------

/**
 * Formats a numeric score for display.
 *
 * Examples:
 *   formatPoints(123.5)  => "123.50"
 *   formatPoints(0)      => "0.00"
 *   formatPoints(-5.123) => "-5.12"
 */
export function formatPoints(points: number): string {
  return points.toFixed(2);
}
