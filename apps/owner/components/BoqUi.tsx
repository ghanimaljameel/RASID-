"use client";

/** Shared bits of the i-BoQ pages: the red→green reliability scale and number formatting. */

export const CONFIDENCE_COLORS = ["#B3261E", "#E8857D", "#E0B341", "#8BC48A", "#2E7D32"] as const;
export const CONFIDENCE_LABELS = ["راجِع فوراً", "مشكوك", "متوسط", "جيد", "موثوق"] as const;

export function ConfidenceDot({ level, size = 12 }: { level: number; size?: number }) {
  const i = Math.min(Math.max(level, 1), 5) - 1;
  return (
    <span
      title={`${CONFIDENCE_LABELS[i]} (${level}/5)`}
      className="inline-block shrink-0 rounded-full"
      style={{ width: size, height: size, backgroundColor: CONFIDENCE_COLORS[i] }}
    />
  );
}

export function ConfidenceLegend({ counts }: { counts?: number[] }) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-navy/70 dark:text-white/70">
      {CONFIDENCE_LABELS.map((label, i) => (
        <span key={label} className="flex items-center gap-1">
          <ConfidenceDot level={i + 1} />
          {label}
          {counts ? <span className="tabular-nums text-navy/40 dark:text-white/40">({counts[i] ?? 0})</span> : null}
        </span>
      ))}
    </div>
  );
}

export const fmt = (n: number | null | undefined, digits = 2) =>
  n === null || n === undefined ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: digits });

export const statusAr: Record<string, string> = {
  AUTO: "تلقائي",
  CONFIRMED: "مؤكَّد",
  CORRECTED: "مُصحَّح",
};
