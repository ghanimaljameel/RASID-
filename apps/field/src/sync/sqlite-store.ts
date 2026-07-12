import * as SQLite from "expo-sqlite";
import type { LocalStore, OutboxOp } from "@rasid/sync";

/**
 * expo-sqlite implementation of LocalStore (spec §9): an outbox queue, a pull
 * cursor, and a small read mirror of pulled entities. Rows are stored as JSON
 * keyed by id so any pulled collection can be mirrored without a fixed schema.
 */
export class SqliteStore implements LocalStore {
  private constructor(private readonly db: SQLite.SQLiteDatabase) {}

  static async open(name = "rasid.db"): Promise<SqliteStore> {
    const db = await SQLite.openDatabaseAsync(name);
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS outbox (
        opId TEXT PRIMARY KEY,
        clientCreatedAt TEXT NOT NULL,
        json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS mirror (
        collection TEXT NOT NULL,
        id TEXT NOT NULL,
        json TEXT NOT NULL,
        PRIMARY KEY (collection, id)
      );
    `);
    return new SqliteStore(db);
  }

  async enqueue(op: OutboxOp): Promise<void> {
    await this.db.runAsync(
      "INSERT OR REPLACE INTO outbox (opId, clientCreatedAt, json) VALUES (?, ?, ?)",
      op.opId,
      op.clientCreatedAt,
      JSON.stringify(op),
    );
  }

  async outbox(): Promise<OutboxOp[]> {
    const rows = await this.db.getAllAsync<{ json: string }>(
      "SELECT json FROM outbox ORDER BY clientCreatedAt ASC",
    );
    return rows.map((r) => JSON.parse(r.json) as OutboxOp);
  }

  async removeOps(opIds: string[]): Promise<void> {
    for (const id of opIds) {
      await this.db.runAsync("DELETE FROM outbox WHERE opId = ?", id);
    }
  }

  async getCursor(): Promise<string | undefined> {
    const row = await this.db.getFirstAsync<{ value: string }>(
      "SELECT value FROM meta WHERE key = 'cursor'",
    );
    return row?.value;
  }

  async setCursor(cursor: string): Promise<void> {
    await this.db.runAsync(
      "INSERT OR REPLACE INTO meta (key, value) VALUES ('cursor', ?)",
      cursor,
    );
  }

  async applyChanges(changes: Record<string, unknown[]>): Promise<void> {
    for (const [collection, rows] of Object.entries(changes)) {
      for (const row of rows) {
        const id = (row as { id?: string }).id;
        if (!id) continue;
        await this.db.runAsync(
          "INSERT OR REPLACE INTO mirror (collection, id, json) VALUES (?, ?, ?)",
          collection,
          id,
          JSON.stringify(row),
        );
      }
    }
  }

  /** Read a mirrored collection (for offline-backed screens). */
  async read<T>(collection: string): Promise<T[]> {
    const rows = await this.db.getAllAsync<{ json: string }>(
      "SELECT json FROM mirror WHERE collection = ?",
      collection,
    );
    return rows.map((r) => JSON.parse(r.json) as T);
  }
}
