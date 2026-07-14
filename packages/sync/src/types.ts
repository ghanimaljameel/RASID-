/**
 * Portable offline-sync contracts (RASID_BUILD_SPEC.md §9). This package holds
 * no platform code — the field app supplies an expo-sqlite LocalStore and an
 * HTTP SyncApi; tests supply in-memory fakes. That is how the airplane-mode
 * test matrix is automated without a device.
 */

export type OpStatus = "applied" | "duplicate" | "conflict" | "error";

/** A queued local mutation. `id` is client-generated for creates (idempotent). */
export interface OutboxOp {
  opId: string;
  entity: "task" | "dailyLog" | "dailyLogPhoto" | "sos" | "observation";
  action: string;
  id: string;
  projectId?: string;
  clientCreatedAt: string;
  data?: Record<string, unknown>;
}

export interface OpResult {
  opId: string;
  status: OpStatus;
  entityId?: string;
  error?: string;
}

export interface PullResult {
  cursor: string;
  changes: Record<string, unknown[]>;
}

/** Transport the engine drives — maps to POST /sync/push and /sync/pull. */
export interface SyncApi {
  push(ops: OutboxOp[]): Promise<{ results: OpResult[] }>;
  pull(deviceId: string, since?: string): Promise<PullResult>;
}

/** Local persistence — outbox queue, pull cursor and the read mirror. */
export interface LocalStore {
  enqueue(op: OutboxOp): Promise<void>;
  outbox(): Promise<OutboxOp[]>;
  removeOps(opIds: string[]): Promise<void>;
  getCursor(): Promise<string | undefined>;
  setCursor(cursor: string): Promise<void>;
  applyChanges(changes: Record<string, unknown[]>): Promise<void>;
}

/** Global sync indicator (spec §7). */
export type SyncBadge = "synced" | "queued" | "offline";

export interface SyncOutcome {
  pushed: number;
  pulled: boolean;
  badge: SyncBadge;
}

/** Thrown by a SyncApi when the network is unreachable (stay queued). */
export class NetworkError extends Error {}
/** Thrown by a SyncApi on 401 (trigger re-auth, then retry). */
export class AuthError extends Error {}
