import type { ProgressEntry } from "@prisma/client";

export interface PeriodBounds {
  start: Date;
  end: Date;
}

/** Parse a `YYYY-MM` period into UTC month bounds. */
export function periodBounds(period: string): PeriodBounds {
  const [y, m] = period.split("-").map(Number);
  if (!y || !m || m < 1 || m > 12) {
    throw new Error(`Invalid period "${period}" (expected YYYY-MM)`);
  }
  const start = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0));
  const end = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
  return { start, end };
}

export interface ZoneProgressDeltas {
  plannedEnd: number;
  verifiedEnd: number;
  plannedDelta: number;
  verifiedDelta: number;
  lei: number | null;
}

/**
 * Compute planned/verified deltas over a period and the Labour Efficiency Index
 * (spec §6): LEI = verified progress delta / planned delta. Baseline is the last
 * entry before the period; the period value is the last entry within it.
 */
export function zoneDeltas(
  entries: ProgressEntry[],
  bounds: PeriodBounds,
): ZoneProgressDeltas {
  const sorted = [...entries].sort((a, b) => +a.date - +b.date);
  const before = sorted.filter((e) => e.date < bounds.start);
  const within = sorted.filter(
    (e) => e.date >= bounds.start && e.date <= bounds.end,
  );

  const baseline = before.at(-1);
  const last = within.at(-1) ?? baseline;

  const plannedStart = baseline?.plannedPct ?? 0;
  const verifiedStart = baseline?.verifiedPct ?? 0;
  const plannedEnd = last?.plannedPct ?? plannedStart;
  const verifiedEnd = last?.verifiedPct ?? verifiedStart;

  const plannedDelta = round1(plannedEnd - plannedStart);
  const verifiedDelta = round1(verifiedEnd - verifiedStart);
  const lei = plannedDelta > 0 ? round2(verifiedDelta / plannedDelta) : null;

  return { plannedEnd, verifiedEnd, plannedDelta, verifiedDelta, lei };
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;
