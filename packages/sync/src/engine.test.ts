import { beforeEach, describe, expect, it, vi } from "vitest";
import { SyncEngine } from "./engine";
import { MemoryStore } from "./memory-store";
import {
  AuthError,
  NetworkError,
  type OpResult,
  type OutboxOp,
  type PullResult,
  type SyncApi,
} from "./types";

/** In-memory stand-in for the server: idempotent by opId, toggleable network/auth. */
class FakeServer implements SyncApi {
  online = true;
  authValid = true;
  readonly appliedOps: OutboxOp[] = [];
  private readonly seen = new Set<string>();
  private serverTime = 1;

  async push(ops: OutboxOp[]): Promise<{ results: OpResult[] }> {
    if (!this.online) throw new NetworkError("offline");
    if (!this.authValid) throw new AuthError("401");
    const results: OpResult[] = ops.map((op) => {
      if (this.seen.has(op.opId)) return { opId: op.opId, status: "duplicate", entityId: op.id };
      this.seen.add(op.opId);
      this.appliedOps.push(op);
      return { opId: op.opId, status: "applied", entityId: op.id };
    });
    return { results };
  }

  async pull(_deviceId: string, _since?: string): Promise<PullResult> {
    if (!this.online) throw new NetworkError("offline");
    return { cursor: String(this.serverTime++), changes: { tasks: [{ id: "t1" }] } };
  }
}

function op(overrides: Partial<OutboxOp>): OutboxOp {
  return {
    opId: Math.random().toString(36).slice(2),
    entity: "dailyLog",
    action: "submit",
    id: "log-1",
    clientCreatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("SyncEngine — airplane-mode test matrix (spec §9)", () => {
  let server: FakeServer;
  let store: MemoryStore;

  beforeEach(() => {
    server = new FakeServer();
    store = new MemoryStore();
  });

  it("1. airplane-mode submit → reconnect flushes the queue", async () => {
    const engine = new SyncEngine({ store, api: server, deviceId: "dev" });
    server.online = false;
    await engine.enqueue(op({ opId: "o1", action: "submit" }));

    const offline = await engine.sync();
    expect(offline.badge).toBe("offline");
    expect(await engine.pendingCount()).toBe(1); // still queued
    expect(server.appliedOps).toHaveLength(0);

    server.online = true;
    const online = await engine.sync();
    expect(online.pushed).toBe(1);
    expect(online.badge).toBe("synced");
    expect(await engine.pendingCount()).toBe(0);
    expect(server.appliedOps).toHaveLength(1);
  });

  it("2. duplicate submit is applied exactly once (idempotent)", async () => {
    const engine = new SyncEngine({ store, api: server, deviceId: "dev" });
    await engine.enqueue(op({ opId: "dup", action: "submit" }));
    await engine.sync();
    // Retry the same op (e.g., app crashed before clearing the outbox).
    await engine.enqueue(op({ opId: "dup", action: "submit" }));
    const res = await engine.sync();

    expect(res.pushed).toBe(1); // resolved (as duplicate)
    expect(server.appliedOps).toHaveLength(1); // server applied once
    expect(await engine.pendingCount()).toBe(0);
  });

  it("3. token expiry offline → re-auth then flush", async () => {
    const onReauth = vi.fn(async () => {
      server.authValid = true; // refresh restores auth
    });
    const engine = new SyncEngine({ store, api: server, deviceId: "dev", onReauth });
    server.authValid = false; // access token expired
    await engine.enqueue(op({ opId: "auth1", action: "complete", entity: "task", id: "t9" }));

    const res = await engine.sync();
    expect(onReauth).toHaveBeenCalledTimes(1);
    expect(res.pushed).toBe(1);
    expect(server.appliedOps).toHaveLength(1);
  });

  it("4. photo-heavy log on 2G: small batches, all ops flush; SOS goes first", async () => {
    const engine = new SyncEngine({ store, api: server, deviceId: "dev", batchSize: 5 });
    for (let i = 0; i < 20; i++) {
      await engine.enqueue(
        op({
          opId: `p${i}`,
          entity: "dailyLogPhoto",
          action: "attachPhoto",
          id: `photo-${i}`,
          clientCreatedAt: new Date(2000 + i).toISOString(),
        }),
      );
    }
    // An SOS raised last must still be pushed first.
    await engine.enqueue(
      op({ opId: "sos1", entity: "sos", action: "create", id: "sos-1", clientCreatedAt: new Date(9999).toISOString() }),
    );

    const res = await engine.sync();
    expect(res.pushed).toBe(21);
    expect(server.appliedOps).toHaveLength(21);
    expect(server.appliedOps[0]?.entity).toBe("sos"); // SOS bypassed ordering
    expect(await engine.pendingCount()).toBe(0);
  });

  it("pulls server changes and advances the cursor after a successful push", async () => {
    const engine = new SyncEngine({ store, api: server, deviceId: "dev" });
    await engine.enqueue(op({ opId: "x1" }));
    await engine.sync();
    expect(store.mirror.tasks).toHaveLength(1);
    expect(await store.getCursor()).toBeDefined();
  });
});
