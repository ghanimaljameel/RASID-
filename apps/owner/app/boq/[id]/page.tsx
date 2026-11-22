"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  boqApi,
  type BoqDocumentSummary,
  type BoqItemRow,
  type BoqReference,
} from "../../../lib/api";
import { useRequireAuth } from "../../../lib/useRequireAuth";
import { CONFIDENCE_COLORS, ConfidenceDot, ConfidenceLegend, fmt, statusAr } from "../../../components/BoqUi";

/** Edition module (paper §4.2.2): validate and correct the placements, guided by the colour scale. */
export default function BoqEditionPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const ready = useRequireAuth();
  const router = useRouter();
  const [ref, setRef] = useState<BoqReference | null>(null);
  const [doc, setDoc] = useState<BoqDocumentSummary | null>(null);
  const [items, setItems] = useState<BoqItemRow[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [reviewOnly, setReviewOnly] = useState(false);
  const [explain, setExplain] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [d, its] = await Promise.all([boqApi.document(id), boqApi.items(id)]);
    setDoc(d);
    setItems(its);
  }, [id]);

  useEffect(() => {
    if (!ready) return;
    boqApi.reference().then(setRef).catch(() => undefined);
    load().catch((e: Error) => setMsg(e.message));
  }, [ready, load]);

  const names = useMemo(() => {
    const m = new Map<string, string>();
    ref?.chapters.forEach((c) => {
      m.set(c.code, c.nameAr);
      c.subchapters.forEach((s) => m.set(s.code, s.nameAr));
    });
    return m;
  }, [ref]);

  if (!ready) return null;

  const visible = (it: BoqItemRow) => !reviewOnly || (it.status === "AUTO" && it.confidence <= 3);
  const unclassified = items.filter((i) => !i.chapterCode && visible(i));

  const replace = (row: BoqItemRow) => setItems((xs) => xs.map((x) => (x.id === row.id ? row : x)));
  const refreshSummary = () => boqApi.document(id).then(setDoc).catch(() => undefined);

  const move = async (it: BoqItemRow, value: string) => {
    const [chapterCode, subchapterCode] = value.split("|");
    if (!chapterCode || !subchapterCode) return;
    try {
      replace(await boqApi.place(it.id, chapterCode, subchapterCode));
      void refreshSummary();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  const confirm = async (it: BoqItemRow) => {
    try {
      replace(await boqApi.confirm(it.id));
      void refreshSummary();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  const itemCard = (it: BoqItemRow) => {
    const tint = CONFIDENCE_COLORS[Math.min(Math.max(it.confidence, 1), 5) - 1];
    return (
      <li
        key={it.id}
        className="rounded-lg border-s-4 bg-white p-3 text-sm shadow-sm dark:bg-white/5"
        style={{ borderInlineStartColor: it.status === "AUTO" ? tint : "#1A3A6B" }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <ConfidenceDot level={it.confidence} size={10} />
              <span className="text-xs tabular-nums text-navy/50 dark:text-white/50">{it.code}</span>
              <span className="rounded-full bg-navy/10 px-2 py-0.5 text-[10px] text-navy dark:bg-white/10 dark:text-white">
                {statusAr[it.status]}
              </span>
            </div>
            <p className="mt-1 text-navy dark:text-white">{it.description}</p>
            {it.sourcePath.length ? (
              <p className="mt-1 text-xs text-navy/40 dark:text-white/40">الموقع الأصلي: {it.sourcePath.join(" › ")}</p>
            ) : null}
          </div>
          <table className="text-xs tabular-nums">
            <thead>
              <tr className="text-navy/40 dark:text-white/40">
                <th className="px-2 font-medium">الكمية</th>
                <th className="px-2 font-medium">السعر</th>
                <th className="px-2 font-medium">المبلغ</th>
              </tr>
            </thead>
            <tbody>
              <tr className="text-navy dark:text-white">
                <td className="px-2 text-center">
                  {fmt(it.quantity)} {it.unit}
                </td>
                <td className="px-2 text-center">{fmt(it.rate)}</td>
                <td className="px-2 text-center">{fmt(it.amount)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select
            value={it.chapterCode && it.subchapterCode ? `${it.chapterCode}|${it.subchapterCode}` : ""}
            onChange={(e) => move(it, e.target.value)}
            className="max-w-full rounded border border-navy/20 bg-white px-2 py-1 text-xs text-navy"
          >
            <option value="">— اختر الباب والفصل —</option>
            {ref?.chapters.map((c) => (
              <optgroup key={c.code} label={`${c.code} ${c.nameAr}`}>
                {c.subchapters.map((s) => (
                  <option key={s.code} value={`${c.code}|${s.code}`}>
                    {s.code} {s.nameAr}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {it.status === "AUTO" && it.chapterCode ? (
            <button onClick={() => confirm(it)} className="rounded bg-success px-2 py-1 text-xs text-white">
              ✓ تأكيد
            </button>
          ) : null}
          <button onClick={() => setExplain(explain === it.id ? null : it.id)} className="text-xs text-gold">
            لماذا؟
          </button>
        </div>
        {explain === it.id ? (
          <div className="mt-2 rounded bg-surface p-2 text-[11px] text-navy/80 dark:bg-white/5 dark:text-white/80" dir="ltr">
            <div>
              chapters:{" "}
              {it.candidates.chapters.map((c) => `${c.code} ${c.score.toFixed(2)}`).join(" · ")} — sub-chapters:{" "}
              {it.candidates.subchapters.map((c) => `${c.code} ${c.score.toFixed(2)}`).join(" · ")} — reliability{" "}
              {it.reliability.toFixed(2)}
            </div>
            <table className="mt-1">
              <thead>
                <tr className="text-navy/50 dark:text-white/50">
                  <th className="pe-3 text-start">term</th>
                  <th className="pe-3">I_f</th>
                  <th className="pe-3">I_p</th>
                  <th className="pe-3">I_e</th>
                  <th className="pe-3">I (OWA)</th>
                </tr>
              </thead>
              <tbody>
                {it.candidates.explanation.map((e) => (
                  <tr key={e.term}>
                    <td className="pe-3">{e.term}</td>
                    <td className="pe-3 text-center">{e.If.toFixed(2)}</td>
                    <td className="pe-3 text-center">{e.Ip.toFixed(2)}</td>
                    <td className="pe-3 text-center">{e.Ie.toFixed(2)}</td>
                    <td className="pe-3 text-center font-semibold">{e.I.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </li>
    );
  };

  const v = doc?.validation;

  return (
    <main className="mx-auto max-w-5xl p-6">
      <Link href="/boq" className="text-sm text-gold">
        ← جداول الكميات
      </Link>
      <header className="mb-4 mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy dark:text-white">{doc?.name ?? "…"}</h1>
          <p className="text-sm text-navy/60 dark:text-white/60">
            {doc?.project.nameAr} · {doc?.format} · {doc?.itemCount} فقرة · {fmt(doc?.totalAmount, 0)} {doc?.project.currency}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {(["xlsx", "csv", "xml"] as const).map((f) => (
            <button
              key={f}
              onClick={() => boqApi.exportDocument(id, f).catch((e: Error) => setMsg(e.message))}
              className="rounded border border-navy/30 px-2 py-1 text-navy dark:border-white/30 dark:text-white"
            >
              تصدير {f.toUpperCase()}
            </button>
          ))}
        </div>
      </header>

      <section className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-card bg-white p-4 shadow-sm dark:bg-navy-dark">
          <div className="text-xs text-navy/50 dark:text-white/50">مدى موثوقية التصنيف</div>
          <div className="mt-2">
            <ConfidenceLegend counts={doc?.confidence} />
          </div>
        </div>
        <div className="rounded-card bg-white p-4 shadow-sm dark:bg-navy-dark">
          <div className="text-xs text-navy/50 dark:text-white/50">التحقق</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-navy dark:text-white">
            {v?.validated ?? 0} / {v?.total ?? 0}
          </div>
          <div className="text-xs text-navy/60 dark:text-white/60">
            دقة المصنِّف على ما تم التحقق منه: الباب {v?.chapterAccuracy ?? "—"}% · الفصل {v?.subchapterAccuracy ?? "—"}%
          </div>
        </div>
        <div className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm dark:bg-navy-dark">
          <label className="flex items-center gap-2 text-sm text-navy dark:text-white">
            <input type="checkbox" checked={reviewOnly} onChange={(e) => setReviewOnly(e.target.checked)} />
            إظهار ما يحتاج مراجعة فقط
          </label>
          <button
            onClick={async () => {
              const r = await boqApi.confirmAll(id, 5);
              setMsg(`تم تأكيد ${r.confirmed} فقرة خضراء`);
              await load();
            }}
            className="rounded bg-success px-3 py-1.5 text-xs font-semibold text-white"
          >
            تأكيد كل الفقرات الخضراء
          </button>
          <button
            onClick={async () => {
              const r = await boqApi.reclassify(id);
              setMsg(`أُعيد تصنيف ${r.reclassified} فقرة (${r.changed} تغيّرت)`);
              await load();
            }}
            className="rounded border border-navy/30 px-3 py-1.5 text-xs text-navy dark:border-white/30 dark:text-white"
          >
            إعادة التصنيف بما تعلّمه النظام
          </button>
        </div>
      </section>
      {msg ? (
        <p className="mb-3 rounded bg-gold/10 p-2 text-sm text-navy dark:text-white" onClick={() => setMsg(null)}>
          {msg}
        </p>
      ) : null}

      <ul className="space-y-2">
        {doc?.chapters.map((c) => {
          const chapterItems = items.filter((i) => i.chapterCode === c.code && visible(i));
          if (reviewOnly && chapterItems.length === 0) return null;
          const worst = Math.min(5, ...items.filter((i) => i.chapterCode === c.code && i.status === "AUTO").map((i) => i.confidence));
          return (
            <li key={c.code}>
              <button
                onClick={() => setOpen(open === c.code ? null : c.code)}
                className="flex w-full items-center justify-between rounded-card bg-navy px-4 py-3 text-start text-white shadow-sm"
              >
                <span className="flex items-center gap-3">
                  <ConfidenceDot level={worst} />
                  <span className="font-semibold">
                    {c.code} — {c.nameAr}
                  </span>
                </span>
                <span className="text-end text-xs">
                  <span className="block tabular-nums">{fmt(c.amount, 0)}</span>
                  <span className="text-white/60">
                    {c.count} فقرة · {c.subchapters.length} فصل{c.needsReview ? ` · ${c.needsReview} للمراجعة` : ""}
                  </span>
                </span>
              </button>
              {open === c.code ? (
                <div className="mt-2 space-y-3 ps-4">
                  {c.subchapters.map((s) => {
                    const subItems = chapterItems.filter((i) => i.subchapterCode === s.code);
                    if (subItems.length === 0) return null;
                    return (
                      <div key={s.code}>
                        <div className="mb-1 flex items-center justify-between rounded bg-navy/10 px-3 py-1.5 text-sm text-navy dark:bg-white/10 dark:text-white">
                          <span className="font-semibold">
                            {s.code} {s.nameAr}
                          </span>
                          <span className="text-xs tabular-nums">
                            {fmt(s.amount, 0)} · {s.count}
                          </span>
                        </div>
                        <ul className="space-y-2">{subItems.map(itemCard)}</ul>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </li>
          );
        })}
        {unclassified.length ? (
          <li>
            <div className="rounded-card bg-danger px-4 py-3 font-semibold text-white">غير مصنّف ({unclassified.length})</div>
            <ul className="mt-2 space-y-2 ps-4">{unclassified.map(itemCard)}</ul>
          </li>
        ) : null}
      </ul>
      {doc && names.size > 0 && doc.chapters.length === 0 && !unclassified.length ? (
        <p className="text-sm text-navy/50">لا فقرات.</p>
      ) : null}

      <button
        onClick={async () => {
          if (!window.confirm("حذف هذا الجدول وجميع فقراته؟")) return;
          await boqApi.remove(id);
          router.push("/boq");
        }}
        className="mt-10 text-xs text-danger"
      >
        حذف الجدول
      </button>
    </main>
  );
}
