import type { LocalStore, OutboxOp } from "./types";

/** In-memory LocalStore for tests and previews. */
export class MemoryStore implements LocalStore {
  private queue: OutboxOp[] = [];
  private cursor: string | undefined;
  readonly mirror: Record<string, unknown[]> = {};

  async enqueue(op: OutboxOp): Promise<void> {
    this.queue.push(op);
  }
  async outbox(): Promise<OutboxOp[]> {
    return [...this.queue];
  }
  async removeOps(opIds: string[]): Promise<void> {
    const drop = new Set(opIds);
    this.queue = this.queue.filter((o) => !drop.has(o.opId));
  }
  async getCursor(): Promise<string | undefined> {
    return this.cursor;
  }
  async setCursor(cursor: string): Promise<void> {
    this.cursor = cursor;
  }
  async applyChanges(changes: Record<string, unknown[]>): Promise<void> {
    for (const [key, rows] of Object.entries(changes)) {
      this.mirror[key] = [...(this.mirror[key] ?? []), ...rows];
    }
  }
}
