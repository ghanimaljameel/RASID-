"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type DailyLogSummary } from "../../../../lib/api";
import { useRequireAuth } from "../../../../lib/useRequireAuth";

const STATUSES = ["SUBMITTED", "APPROVED", "RETURNED", "DRAFT"] as const;
const statusAr: Record<string, string> = {
  DRAFT: "مسودة",
  SUBMITTED: "مُرسلة",
  APPROVED: "معتمدة",
  RETURNED: "مُعادة",
};

export default function LogsListPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const ready = useRequireAuth();
  const [logs, setLogs] = useState<DailyLogSummary[]>([]);
  const [filter, setFilter] = useState<string>("SUBMITTED");

  useEffect(() => {
    if (ready) api.logs(id, filter || undefined).then(setLogs).catch(() => undefined);
  }, [ready, id, filter]);

  if (!ready) return null;

  return (
    <main className="mx-auto max-w-3xl p-6">
      <Link href="/" className="text-sm text-gold">
        ← المشاريع
      </Link>
      <h1 className="mb-4 mt-2 text-2xl font-bold text-navy">التقارير اليومية</h1>

      <div className="mb-4 flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`rounded-full px-3 py-1 text-sm ${
              filter === s ? "bg-navy text-white" : "bg-white text-navy"
            }`}
          >
            {statusAr[s]}
          </button>
        ))}
      </div>

      <ul className="space-y-2">
        {logs.map((l) => (
          <li key={l.id}>
            <Link
              href={`/logs/${l.id}`}
              className="flex items-center justify-between rounded-card bg-white p-4 shadow-sm hover:bg-white/70"
            >
              <div>
                <div className="font-semibold text-navy">
                  {new Date(l.date).toLocaleDateString("ar")}
                </div>
                <div className="text-xs text-navy/50">
                  {l.headcount} عامل · {l._count?.photos ?? 0} صورة
                </div>
              </div>
              <span className="rounded-full bg-navy/10 px-2 py-0.5 text-xs text-navy">
                {statusAr[l.status]}
              </span>
            </Link>
          </li>
        ))}
        {logs.length === 0 ? (
          <li className="text-sm text-navy/50">لا توجد تقارير بهذه الحالة.</li>
        ) : null}
      </ul>
    </main>
  );
}
