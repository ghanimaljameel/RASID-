"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { boqApi, type BoqReference, type BoqSearchResult } from "../../../lib/api";
import { useRequireAuth } from "../../../lib/useRequireAuth";
import { ConfidenceDot, fmt } from "../../../components/BoqUi";

interface Filters {
  q: string;
  chapter: string;
  subchapter: string;
  unit: string;
  minQuantity: string;
  maxQuantity: string;
  minRate: string;
  maxRate: string;
}
const EMPTY: Filters = { q: "", chapter: "", subchapter: "", unit: "", minQuantity: "", maxQuantity: "", minRate: "", maxRate: "" };

/** Retrieval module (paper §4.2.3): query the integrated repository across all projects. */
export default function BoqSearchPage() {
  const ready = useRequireAuth();
  const [ref, setRef] = useState<BoqReference | null>(null);
  const [f, setF] = useState<Filters>(EMPTY);
  const [page, setPage] = useState(1);
  const [res, setRes] = useState<BoqSearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const query = (p = page) => ({ ...f, page: p, pageSize: 25 });

  const run = async (p = 1) => {
    setPage(p);
    setError(null);
    try {
      setRes(await boqApi.search(query(p)));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  useEffect(() => {
    if (!ready) return;
    boqApi.reference().then(setRef).catch(() => undefined);
    boqApi.search({ pageSize: 25 }).then(setRes).catch(() => undefined);
  }, [ready]);

  if (!ready) return null;

  const set = (k: keyof Filters) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const subs = ref?.chapters.find((c) => c.code === f.chapter)?.subchapters ?? [];
  const pages = res ? Math.max(1, Math.ceil(res.total / res.pageSize)) : 1;
  const input = "mt-1 w-full rounded border border-navy/20 bg-white px-2 py-1.5 text-sm text-navy";

  return (
    <main className="mx-auto max-w-6xl p-6">
      <Link href="/boq" className="text-sm text-gold">
        ← جداول الكميات
      </Link>
      <h1 className="mb-1 mt-2 text-2xl font-bold text-navy dark:text-white">البحث في المستودع الموحّد</h1>
      <p className="mb-5 text-sm text-navy/60 dark:text-white/60">
        كل فقرات جميع المشاريع في هيكل واحد — ابحث بالوصف أو الباب أو الكمية أو السعر، وقارن الأسعار بين المشاريع.
      </p>

      <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
        <aside className="h-fit space-y-3 rounded-card bg-white p-4 shadow-sm dark:bg-navy-dark">
          <h2 className="text-sm font-semibold text-navy dark:text-white">المرشّحات</h2>
          <label className="block text-xs text-navy/70 dark:text-white/70">
            الوصف يحتوي
            <input value={f.q} onChange={set("q")} onKeyDown={(e) => e.key === "Enter" && run(1)} placeholder="مثال: خرسانة / tiles" className={input} />
          </label>
          <label className="block text-xs text-navy/70 dark:text-white/70">
            الباب
            <select value={f.chapter} onChange={(e) => setF((x) => ({ ...x, chapter: e.target.value, subchapter: "" }))} className={input}>
              <option value="">الكل</option>
              {ref?.chapters.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} {c.nameAr}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-navy/70 dark:text-white/70">
            الفصل
            <select value={f.subchapter} onChange={set("subchapter")} disabled={!subs.length} className={input}>
              <option value="">الكل</option>
              {subs.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.code} {s.nameAr}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-navy/70 dark:text-white/70">
            الوحدة
            <input value={f.unit} onChange={set("unit")} placeholder="m3 / م2" className={input} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-navy/70 dark:text-white/70">
              الكمية من
              <input value={f.minQuantity} onChange={set("minQuantity")} inputMode="decimal" className={input} />
            </label>
            <label className="text-xs text-navy/70 dark:text-white/70">
              إلى
              <input value={f.maxQuantity} onChange={set("maxQuantity")} inputMode="decimal" className={input} />
            </label>
            <label className="text-xs text-navy/70 dark:text-white/70">
              السعر من
              <input value={f.minRate} onChange={set("minRate")} inputMode="decimal" className={input} />
            </label>
            <label className="text-xs text-navy/70 dark:text-white/70">
              إلى
              <input value={f.maxRate} onChange={set("maxRate")} inputMode="decimal" className={input} />
            </label>
          </div>
          <div className="flex gap-2">
            <button onClick={() => run(1)} className="flex-1 rounded-lg bg-navy px-3 py-2 text-sm font-semibold text-white">
              بحث
            </button>
            <button
              onClick={() => {
                setF(EMPTY);
                void boqApi.search({ pageSize: 25 }).then(setRes);
              }}
              className="rounded-lg border border-navy/30 px-3 py-2 text-sm text-navy dark:border-white/30 dark:text-white"
            >
              مسح
            </button>
          </div>

          {res ? (
            <div className="rounded-lg bg-surface p-3 text-xs text-navy dark:bg-white/5 dark:text-white">
              <div>
                الفقرات المختارة: <b className="tabular-nums">{res.stats.count}</b>
              </div>
              <div>
                متوسط الكمية: <b className="tabular-nums">{fmt(res.stats.avgQuantity)}</b>
              </div>
              <div>
                متوسط السعر: <b className="tabular-nums">{fmt(res.stats.avgRate)}</b>
              </div>
              <div>
                المجموع: <b className="tabular-nums">{fmt(res.stats.totalAmount, 0)}</b>
              </div>
              <div className="mt-2 flex gap-1">
                {(["xlsx", "csv", "xml"] as const).map((fmtName) => (
                  <button
                    key={fmtName}
                    onClick={() => boqApi.exportSearch(query(1), fmtName).catch((e: Error) => setError(e.message))}
                    className="rounded border border-navy/30 px-2 py-0.5 dark:border-white/30"
                  >
                    {fmtName.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </aside>

        <section>
          {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}
          {res && res.stats.byUnit.length ? (
            <div className="mb-4 overflow-x-auto rounded-card bg-white shadow-sm dark:bg-navy-dark">
              <table className="w-full min-w-[560px] text-xs">
                <caption className="p-3 text-start text-sm font-semibold text-navy dark:text-white">
                  الأسعار حسب الوحدة (لا معنى لمتوسط سعر يخلط وحدات مختلفة)
                </caption>
                <thead>
                  <tr className="text-navy/50 dark:text-white/50">
                    <th className="p-2 text-start font-medium">الوحدة</th>
                    <th className="p-2 text-end font-medium">عدد</th>
                    <th className="p-2 text-end font-medium">أدنى سعر</th>
                    <th className="p-2 text-end font-medium">متوسط</th>
                    <th className="p-2 text-end font-medium">أعلى سعر</th>
                    <th className="p-2 text-end font-medium">مجموع الكمية</th>
                    <th className="p-2 text-end font-medium">المبلغ</th>
                  </tr>
                </thead>
                <tbody>
                  {res.stats.byUnit.map((u) => (
                    <tr key={u.unit ?? "—"} className="border-t border-navy/5 tabular-nums dark:border-white/10">
                      <td className="p-2">{u.unit ?? "—"}</td>
                      <td className="p-2 text-end">{u.count}</td>
                      <td className="p-2 text-end">{fmt(u.minRate)}</td>
                      <td className="p-2 text-end font-semibold">{fmt(u.avgRate)}</td>
                      <td className="p-2 text-end">{fmt(u.maxRate)}</td>
                      <td className="p-2 text-end">{fmt(u.totalQuantity)}</td>
                      <td className="p-2 text-end">{fmt(u.totalAmount, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <ul className="space-y-2">
            {res?.items.map((it) => (
              <li key={it.id} className="rounded-card bg-white p-4 text-sm shadow-sm dark:bg-navy-dark">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-navy/50 dark:text-white/50">
                      <ConfidenceDot level={it.confidence} size={10} />
                      {it.chapterCode} › {it.subchapterCode}
                      <span>·</span>
                      <Link href={`/boq/${it.document.id}`} className="text-gold">
                        {it.document.project.nameAr} / {it.document.name}
                      </Link>
                    </div>
                    <p className="mt-1 text-navy dark:text-white">{it.description}</p>
                  </div>
                  <div className="text-end text-xs tabular-nums text-navy dark:text-white">
                    <div>
                      {fmt(it.quantity)} {it.unit}
                    </div>
                    <div>× {fmt(it.rate)}</div>
                    <div className="font-semibold">= {fmt(it.amount)}</div>
                  </div>
                </div>
              </li>
            ))}
            {res && res.items.length === 0 ? <li className="text-sm text-navy/50">لا نتائج.</li> : null}
          </ul>
          {res && pages > 1 ? (
            <div className="mt-4 flex items-center justify-center gap-3 text-sm text-navy dark:text-white">
              <button disabled={page <= 1} onClick={() => run(page - 1)} className="disabled:opacity-30">
                السابق
              </button>
              <span className="tabular-nums">
                {page} / {pages}
              </span>
              <button disabled={page >= pages} onClick={() => run(page + 1)} className="disabled:opacity-30">
                التالي
              </button>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
