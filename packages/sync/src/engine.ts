import {
  AuthError,
  NetworkError,
  type LocalStore,
  type OutboxOp,
  type SyncApi,
  type SyncBadge,
  type SyncOutcome,
} from "./types";

export interface SyncEngineOptions {
  store: LocalStore;
  api: SyncApi;
  deviceId: string;
  /** Max ops per push (small on 2G / photo-heavy logs). Default 20. */
  batchSize?: number;
  /** Called once on AuthError to refresh the token before a single retry. */
  onReauth?: () => Promise<void>;
}

/** SOS bypasses queue ordering — always first (spec §9). */
function sosFirst(a: OutboxOp, b: OutboxOp): number {
  if ((a.entity === "sos") !== (b.entity === "sos")) {
    return a.entity === "sos" ? -1 : 1;
  }
  return a.clientCreatedAt.localeCompare(b.clientCreatedAt);
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/**
 * Drives the outbox → server → mirror cycle. Network failures leave ops
 * queued; auth failures trigger one re-auth + retry; the server dedups by
 * opId so re-pushes are safe (spec §9).
 */
export class SyncEngine {
  private readonly store: LocalStore;
  private readonly api: SyncApi;
  private readonly deviceId: string;
  private readonly batchSize: number;
  private readonly onReauth?: () => Promise<void>;
  private running = false;

  constructor(opts: SyncEngineOptions) {
    this.store = opts.store;
    this.api = opts.api;
    this.deviceId = opts.deviceId;
    this.batchSize = opts.batchSize ?? 20;
    this.onReauth = opts.onReauth;
  }

  enqueue(op: OutboxOp): Promise<void> {
    return this.store.enqueue(op);
  }

  async pendingCount(): Promise<number> {
    return (await this.store.outbox()).length;
  }

  async badge(): Promise<SyncBadge> {
    return (await this.pendingCount()) > 0 ? "queued" : "synced";
  }

  /** Push the outbox (batched, SOS-first) then pull server changes. */
  async sync(): Promise<SyncOutcome> {
    if (this.running) return { pushed: 0, pulled: false, badge: await this.badge() };
    this.running = true;
    try {
      let pushed = 0;
      const queued = (await this.store.outbox()).sort(sosFirst);

      for (const batch of chunk(queued, this.batchSize)) {
        const resolved = await this.pushBatch(batch);
        if (resolved === null) {
          // Offline — leave everything queued.
          return { pushed, pulled: false, badge: "offline" };
        }
        await this.store.removeOps(resolved.map((r) => r.opId));
        pushed += resolved.length;
      }

      const pulled = await this.pullChanges();
      return { pushed, pulled, badge: await this.badge() };
    } finally {
      this.running = false;
    }
  }

  /** Returns resolved results, or null if the network was unreachable. */
  private async pushBatch(batch: OutboxOp[], retried = false): Promise<
    { opId: string }[] | null
  > {
    try {
      const { results } = await this.api.push(batch);
      return results; // every op comes back resolved (applied/duplicate/conflict/error)
    } catch (err) {
      if (err instanceof AuthError && !retried && this.onReauth) {
        await this.onReauth();
        return this.pushBatch(batch, true);
      }
      if (err instanceof NetworkError || err instanceof AuthError) return null;
      throw err;
    }
  }

  private async pullChanges(): Promise<boolean> {
    try {
      const since = await this.store.getCursor();
      const { cursor, changes } = await this.api.pull(this.deviceId, since);
      await this.store.applyChanges(changes);
      await this.store.setCursor(cursor);
      return true;
    } catch (err) {
      if (err instanceof NetworkError || err instanceof AuthError) return false;
      throw err;
    }
  }
}
