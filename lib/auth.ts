import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { NextRequest } from "next/server";
import prisma from "@/lib/db";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  role: string;
}

interface JWTPayload {
  sub: string;
  email: string;
  username: string;
  role: string;
  iat: number;
  exp: number;
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const SALT_ROUNDS = 12;
const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret-change-me";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? "7d";

// ---------------------------------------------------------------------------
// Password helpers
// ---------------------------------------------------------------------------

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ---------------------------------------------------------------------------
// Token helpers
// ---------------------------------------------------------------------------

export function generateToken(user: AuthUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}

export function verifyToken(token: string): AuthUser | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
    return {
      id: decoded.sub,
      email: decoded.email,
      username: decoded.username,
      role: decoded.role,
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Middleware helper – extract current user from a Next.js API route request
// ---------------------------------------------------------------------------

export async function getCurrentUser(
  req: NextRequest
): Promise<AuthUser | null> {
  // Try Authorization header first
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7);
    const user = verifyToken(token);
    if (user) return user;
  }

  // Fallback: try cookie
  const tokenCookie = req.cookies.get("token")?.value;
  if (tokenCookie) {
    const user = verifyToken(tokenCookie);
    if (user) return user;
  }

  return null;
}

/**
 * Convenience wrapper that throws a 401-style error when no valid user is
 * found. Use in API route handlers where authentication is required.
 */
export async function requireUser(req: NextRequest): Promise<AuthUser> {
  const user = await getCurrentUser(req);
  if (!user) {
    throw new Error("Unauthorized");
  }

  // Optionally verify the user still exists in the database
  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, email: true, username: true, role: true },
  });

  if (!dbUser) {
    throw new Error("User not found");
  }

  return {
    id: dbUser.id,
    email: dbUser.email,
    username: dbUser.username,
    role: dbUser.role,
  };
}
