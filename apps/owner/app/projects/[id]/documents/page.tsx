"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type DocumentRow, type RfiRow } from "../../../../lib/api";
import { useRequireAuth } from "../../../../lib/useRequireAuth";

const statusAr: Record<string, string> = {
  DRAFT: "مسودة",
  IN_REVIEW: "قيد المراجعة",
  APPROVED: "معتمد",
  SUPERSEDED: "مُستبدل",
  OPEN: "مفتوح",
  ANSWERED: "مُجاب",
  CLOSED: "مغلق",
};

export default function DocumentsPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const ready = useRequireAuth();
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [rfis, setRfis] = useState<RfiRow[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!ready) return;
    api.documents(id, search || undefined).then(setDocs).catch(() => undefined);
  }, [ready, id, search]);

  useEffect(() => {
    if (ready) api.rfis(id).then(setRfis).catch(() => undefined);
  }, [ready, id]);

  if (!ready) return null;

  return (
    <main className="mx-auto max-w-4xl p-6">
      <Link href={`/projects/${id}`} className="text-sm text-gold">
        ← لوحة المتابعة
      </Link>
      <h1 className="mb-4 mt-2 text-2xl font-bold text-navy">المستندات</h1>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="بحث بالعنوان أو الرقم…"
        className="mb-4 w-full rounded-lg border border-navy/20 px-3 py-2"
      />

      <div className="overflow-x-auto rounded-card bg-white shadow-sm">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="text-navy/50">
              <th className="p-3 text-start font-medium">الرقم</th>
              <th className="p-3 text-start font-medium">العنوان</th>
              <th className="p-3 text-start font-medium">التصنيف</th>
              <th className="p-3 text-center font-medium">الحالة</th>
            </tr>
          </thead>
          <tbody>
            {docs.slice(0, 50).map((d) => (
              <tr key={d.id} className="border-t border-navy/5">
                <td className="p-3 tabular-nums text-navy/70">{d.number}</td>
                <td className="p-3 text-navy">{d.title}</td>
                <td className="p-3 text-navy/60">{d.category}</td>
                <td className="p-3 text-center">
                  <span className="rounded-full bg-navy/10 px-2 py-0.5 text-xs text-navy">
                    {statusAr[d.status] ?? d.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {docs.length === 0 ? (
          <p className="p-4 text-sm text-navy/50">لا توجد مستندات.</p>
        ) : (
          <p className="p-3 text-xs text-navy/40">
            عرض {Math.min(docs.length, 50)} من {docs.length}
          </p>
        )}
      </div>

      <h2 className="mb-3 mt-8 text-sm font-semibold text-navy">سجل الاستفسارات (RFI)</h2>
      <ul className="space-y-2">
        {rfis.map((r) => (
          <li
            key={r.id}
            className={`rounded-card bg-white p-4 shadow-sm ${
              r.overdue ? "border border-danger/40" : ""
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-navy">{r.number}</span>
              <span className="flex items-center gap-2">
                {r.overdue ? (
                  <span className="rounded-full bg-danger/10 px-2 py-0.5 text-xs font-semibold text-danger">
                    متأخر
                  </span>
                ) : null}
                <span className="rounded-full bg-navy/10 px-2 py-0.5 text-xs text-navy">
                  {statusAr[r.status] ?? r.status}
                </span>
              </span>
            </div>
            <p className="mt-1 text-sm text-navy/70">{r.question}</p>
            {r.answer ? (
              <p className="mt-1 text-sm text-success">↳ {r.answer}</p>
            ) : null}
          </li>
        ))}
        {rfis.length === 0 ? (
          <li className="text-sm text-navy/50">لا استفسارات.</li>
        ) : null}
      </ul>
    </main>
  );
}
