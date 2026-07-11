import * as React from "react";

export type SyncState = "synced" | "queued" | "offline";

const styles: Record<SyncState, string> = {
  synced: "bg-success/10 text-success",
  queued: "bg-warning/10 text-warning",
  offline: "bg-navy/10 text-navy/60",
};

export interface SyncBadgeProps {
  state: SyncState;
  label: string;
}

/** Sync status chip (spec §7 global sync indicator). */
export function SyncBadge({ state, label }: SyncBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${styles[state]}`}
    >
      {label}
    </span>
  );
}
