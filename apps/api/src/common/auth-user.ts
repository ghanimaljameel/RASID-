import type { Role } from "@prisma/client";

/**
 * The authenticated principal attached to each request (`req.user`) and stored
 * in the async request context. Derived from a verified access token.
 */
export interface AuthUser {
  userId: string;
  orgId: string;
  role: Role;
}

/** Access-token JWT payload. */
export interface AccessTokenPayload {
  sub: string; // userId
  orgId: string;
  role: Role;
}

/** Refresh-token JWT payload — carries tokenVersion for invalidation. */
export interface RefreshTokenPayload {
  sub: string; // userId
  tv: number; // tokenVersion
}
