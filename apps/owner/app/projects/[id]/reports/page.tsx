"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type ReportRunRow } from "../../../../lib/api";
import { useRequireAuth } from "../../../../lib/useRequireAuth";

export default function ReportsPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const ready = useRequireAuth();
  const [runs, setRuns] = useState<ReportRunRow[]>([]);
  const [period, setPeriod] = useState("2026-06");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setRuns(await api.reports(id));
  }

  useEffect(() => {
    if (ready) load().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, id]);

  if (!ready) return null;

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      await api.generateReport(id, period);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر التوليد");
    } finally {
      setBusy(false);
    }
  }

  async function download(runId: string) {
    const r = await api.report(runId);
    const url = r.pdfUrl ?? r.docxUrl;
    if (url) window.open(url, "_blank");
  }

  return (
    <main className="mx-auto max-w-3xl p-6">
      <Link href={`/projects/${id}`} className="text-sm text-gold">
        ← لوحة المتابعة
      </Link>
      <h1 className="mb-4 mt-2 text-2xl font-bold text-navy">التقارير الشهرية</h1>

      <div className="mb-6 flex items-center gap-3 rounded-card bg-white p-4 shadow-sm">
        <input
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          placeholder="YYYY-MM"
          className="w-32 rounded-lg border border-navy/20 px-3 py-2"
        />
        <button
          onClick={generate}
          disabled={busy}
          className="rounded-lg bg-navy px-4 py-2 font-medium text-white disabled:opacity-50"
        >
          {busy ? "جارٍ التوليد…" : "توليد الآن"}
        </button>
        {error ? <span className="text-sm text-danger">{error}</span> : null}
      </div>

      <ul className="space-y-2">
        {runs.map((r) => (
          <li
            key={r.id}
            className="flex items-center justify-between rounded-card bg-white p-4 shadow-sm"
          >
            <div>
              <div className="font-semibold text-navy">{r.period}</div>
              <div className="text-xs text-navy/50">
                {new Date(r.createdAt).toLocaleString("ar")}
              </div>
            </div>
            <button onClick={() => download(r.id)} className="text-sm text-gold">
              تنزيل {r.pdfFileId ? "PDF" : "DOCX"} ↓
            </button>
          </li>
        ))}
        {runs.length === 0 ? (
          <li className="text-sm text-navy/50">لا توجد تقارير بعد.</li>
        ) : null}
      </ul>
    </main>
  );
}
