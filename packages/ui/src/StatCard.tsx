import * as React from "react";
import { Card } from "./Card";

export interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
}

/** KPI tile for the owner dashboard overview (spec §8). */
export function StatCard({ label, value, hint }: StatCardProps) {
  return (
    <Card>
      <div className="text-xs text-navy/60 dark:text-white/60">{label}</div>
      <div className="mt-1 text-2xl font-bold text-navy dark:text-white">
        {value}
      </div>
      {hint ? (
        <div className="mt-1 text-xs text-gold">{hint}</div>
      ) : null}
    </Card>
  );
}
