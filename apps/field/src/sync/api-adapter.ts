import {
  AuthError,
  NetworkError,
  type OpResult,
  type OutboxOp,
  type PullResult,
  type SyncApi,
} from "@rasid/sync";
import { api, ApiError } from "../api";

/** Wrap a thrown error into the sync engine's Network/Auth signals. */
function translate(err: unknown): never {
  if (err instanceof ApiError) {
    if (err.status === 401) throw new AuthError(err.message);
    // 5xx / transient → treat as network so ops stay queued.
    if (err.status >= 500) throw new NetworkError(err.message);
    throw err; // 4xx business errors surface as-is (shouldn't happen for sync)
  }
  // fetch() rejects with TypeError when offline.
  throw new NetworkError(err instanceof Error ? err.message : String(err));
}

/** Build a SyncApi bound to the current access token + device id. */
export function makeSyncApi(getToken: () => string | null, deviceId: string): SyncApi {
  return {
    async push(ops: OutboxOp[]): Promise<{ results: OpResult[] }> {
      const token = getToken();
      if (!token) throw new AuthError("no token");
      try {
        const res = await api.syncPush(token, ops);
        return res as { results: OpResult[] };
      } catch (err) {
        translate(err);
      }
    },
    async pull(dev: string, since?: string): Promise<PullResult> {
      const token = getToken();
      if (!token) throw new AuthError("no token");
      try {
        return await api.syncPull(token, dev ?? deviceId, since);
      } catch (err) {
        translate(err);
      }
    },
  };
}
