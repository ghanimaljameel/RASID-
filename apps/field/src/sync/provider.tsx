import * as React from "react";
import {
  SyncEngine,
  type OutboxOp,
  type SyncBadge as Badge,
} from "@rasid/sync";
import { useAuth } from "../auth";
import { SqliteStore } from "./sqlite-store";
import { makeSyncApi } from "./api-adapter";

const DEVICE_ID = "field";
const SYNC_INTERVAL_MS = 15000;

interface SyncState {
  badge: Badge;
  pending: number;
  enqueue: (op: OutboxOp) => Promise<void>;
  syncNow: () => Promise<void>;
  /** Read a pulled collection from the local SQLite mirror (offline reads, §9). */
  readMirror: <T>(collection: string) => Promise<T[]>;
}

const SyncContext = React.createContext<SyncState | undefined>(undefined);

/** New op id — avoids a uuid dependency. */
export function newOpId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { getToken, refresh } = useAuth();
  const [badge, setBadge] = React.useState<Badge>("synced");
  const [pending, setPending] = React.useState(0);
  const engineRef = React.useRef<SyncEngine | null>(null);
  const storeRef = React.useRef<SqliteStore | null>(null);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      const store = await SqliteStore.open();
      if (!alive) return;
      storeRef.current = store;
      engineRef.current = new SyncEngine({
        store,
        api: makeSyncApi(getToken, DEVICE_ID),
        deviceId: DEVICE_ID,
        batchSize: 10,
        onReauth: refresh,
      });
      void runSync();
    })();
    const timer = setInterval(() => void runSync(), SYNC_INTERVAL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runSync = React.useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    const outcome = await engine.sync();
    setBadge(outcome.badge);
    setPending(await engine.pendingCount());
  }, []);

  const enqueue = React.useCallback(
    async (op: OutboxOp) => {
      const engine = engineRef.current;
      if (!engine) return;
      await engine.enqueue(op);
      setPending(await engine.pendingCount());
      setBadge("queued");
      void runSync();
    },
    [runSync],
  );

  const readMirror = React.useCallback(async <T,>(collection: string): Promise<T[]> => {
    return storeRef.current ? storeRef.current.read<T>(collection) : [];
  }, []);

  const value = React.useMemo<SyncState>(
    () => ({ badge, pending, enqueue, syncNow: runSync, readMirror }),
    [badge, pending, enqueue, runSync, readMirror],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncState {
  const ctx = React.useContext(SyncContext);
  if (!ctx) throw new Error("useSync must be used within SyncProvider");
  return ctx;
}
