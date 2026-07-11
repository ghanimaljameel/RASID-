import { AsyncLocalStorage } from "node:async_hooks";
import type { AuthUser } from "./auth-user";

export interface RequestContext {
  user?: AuthUser;
}

/**
 * Per-request store (AsyncLocalStorage). Seeded from the authenticated user by
 * RequestContextInterceptor and read by the Prisma audit extension so every
 * mutation can be attributed to an actor + org (spec §4/§5) without threading
 * the user through every call.
 */
export const requestContext = new AsyncLocalStorage<RequestContext>();

export function currentUser(): AuthUser | undefined {
  return requestContext.getStore()?.user;
}
