"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  api,
  boqApi,
  fileToBase64,
  type BoqDocumentRow,
  type BoqPreview,
  type BoqRole,
  type BoqSchema,
  type Project,
} from "../../lib/api";
import { useRequireAuth } from "../../lib/useRequireAuth";
import { ConfidenceDot, ConfidenceLegend, fmt } from "../../components/BoqUi";

const ROLES: Array<[BoqRole, string]> = [
  ["code", "الرقم"],
  ["description", "الوصف"],
  ["unit", "الوحدة"],
  ["quantity", "الكمية"],
  ["rate", "سعر الوحدة"],
  ["amount", "المبلغ"],
];

const detectionAr: Record<string, string> = {
  header: "من صف العناوين",
  content: "من محتوى الأعمدة (بلا عناوين)",
  schema: "من المخطط المُدخل",
  auto: "تلقائي",
};

const colLetter = (n?: number) => {
  if (!n) return "—";
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
};

/** Acquisition module (paper §4.2.1): upload any BoQ, check the detected layout, import. */
export default function BoqAcquisitionPage() {
  const ready = useRequireAuth();
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [docs, setDocs] = useState<BoqDocumentRow[]>([]);
  const [projectId, setProjectId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [showSchema, setShowSchema] = useState(false);
  const [headerRow, setHeaderRow] = useState("");
  const [cols, setCols] = useState<Partial<Record<BoqRole, string>>>({});
  const [xmlItemTag, setXmlItemTag] = useState("");
  const [preview, setPreview] = useState<BoqPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    api.projects().then((p) => {
      setProjects(p);
      if (p[0]) setProjectId((cur) => cur || p[0]!.id);
    }).catch(() => undefined);
    boqApi.documents().then(setDocs).catch(() => undefined);
  }, [ready]);

  if (!ready) return null;

  const schema = (): BoqSchema | undefined => {
    if (!showSchema) return undefined;
    const columns = Object.fromEntries(Object.entries(cols).filter(([, v]) => v && v.trim()));
    const s: BoqSchema = {};
    if (headerRow || Object.keys(columns).length) {
      s.table = { ...(headerRow ? { headerRow: Number(headerRow) } : {}), ...(Object.keys(columns).length ? { columns } : {}) };
    }
    if (xmlItemTag.trim()) s.xml = { itemTag: xmlItemTag.trim() };
    return Object.keys(s).length ? s : undefined;
  };

  const body = async () => ({
    fileName: file!.name,
    contentBase64: await fileToBase64(file!),
    name: name || undefined,
    schema: schema(),
  });

  const run = async (kind: "preview" | "import") => {
    if (!file || !projectId) return;
    setBusy(true);
    setError(null);
    try {
      if (kind === "preview") setPreview(await boqApi.preview(projectId, await body()));
      else {
        const doc = await boqApi.import(projectId, await body());
        router.push(`/boq/${doc.id}`);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-5xl p-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/" className="text-sm text-gold">
            ← المشاريع
          </Link>
          <h1 className="text-2xl font-bold text-navy dark:text-white">جداول الكميات — i-BoQ</h1>
          <p className="text-sm text-navy/60 dark:text-white/60">
            استيراد أي جدول كميات (Excel أو CSV أو XML) وتصنيف فقراته تلقائياً إلى هيكل موحّد: مشروع ← باب ← فصل ← فقرة.
          </p>
        </div>
        <Link href="/boq/search" className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white">
          البحث في كل الجداول
        </Link>
      </header>

      {/* ---- acquisition form ---- */}
      <section className="rounded-card bg-white p-5 shadow-sm dark:bg-navy-dark">
        <h2 className="mb-4 text-sm font-semibold text-navy dark:text-white">استيراد جدول كميات</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="text-sm text-navy/70 dark:text-white/70">
            المشروع
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-navy/20 bg-white px-3 py-2 text-navy"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameAr} ({p.code})
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-navy/70 dark:text-white/70">
            الملف (.xlsx / .csv / .xml)
            <input
              type="file"
              accept=".xlsx,.xlsm,.csv,.tsv,.txt,.xml"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setPreview(null);
              }}
              className="mt-1 block w-full text-sm"
            />
          </label>
          <label className="text-sm text-navy/70 dark:text-white/70">
            اسم الجدول (اختياري)
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={file?.name.replace(/\.[^.]+$/, "") ?? ""}
              className="mt-1 w-full rounded-lg border border-navy/20 px-3 py-2 text-navy"
            />
          </label>
        </div>

        <button onClick={() => setShowSchema((v) => !v)} className="mt-4 text-sm text-gold">
          {showSchema ? "▾" : "▸"} مخطط الملف (اختياري — يُكتشف تلقائياً إن تُرك فارغاً)
        </button>
        {showSchema ? (
          <div className="mt-3 grid gap-3 rounded-lg bg-surface p-4 sm:grid-cols-4 dark:bg-white/5">
            <label className="text-xs text-navy/70 dark:text-white/70">
              صف العناوين (0 = لا يوجد)
              <input
                value={headerRow}
                onChange={(e) => setHeaderRow(e.target.value.replace(/\D/g, ""))}
                className="mt-1 w-full rounded border border-navy/20 px-2 py-1 text-navy"
              />
            </label>
            {ROLES.map(([role, label]) => (
              <label key={role} className="text-xs text-navy/70 dark:text-white/70">
                عمود {label}
                <input
                  value={cols[role] ?? ""}
                  onChange={(e) => setCols((c) => ({ ...c, [role]: e.target.value.toUpperCase() }))}
                  placeholder="A / B / 3"
                  className="mt-1 w-full rounded border border-navy/20 px-2 py-1 text-navy"
                />
              </label>
            ))}
            <label className="text-xs text-navy/70 dark:text-white/70">
              عنصر الفقرة في XML
              <input
                value={xmlItemTag}
                onChange={(e) => setXmlItemTag(e.target.value)}
                placeholder="Item"
                className="mt-1 w-full rounded border border-navy/20 px-2 py-1 text-navy"
              />
            </label>
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            disabled={!file || busy}
            onClick={() => run("preview")}
            className="rounded-lg border border-navy px-4 py-2 text-sm font-semibold text-navy disabled:opacity-40 dark:border-white dark:text-white"
          >
            معاينة
          </button>
          <button
            disabled={!file || busy}
            onClick={() => run("import")}
            className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {busy ? "جارٍ المعالجة…" : "استيراد وتصنيف"}
          </button>
        </div>
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      </section>

      {/* ---- preview ---- */}
      {preview ? (
        <section className="mt-6 rounded-card bg-white p-5 shadow-sm dark:bg-navy-dark">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-navy dark:text-white">
              المعاينة — {preview.format} · {preview.itemCount} فقرة
            </h2>
            <ConfidenceLegend />
          </div>
          {preview.layout.sheets?.map((s) => (
            <div key={s.sheet} className="mb-2 rounded-lg bg-surface p-3 text-xs text-navy/80 dark:bg-white/5 dark:text-white/80">
              <b>{s.sheet}</b> — صف العناوين: {s.headerRow || "لا يوجد"} · الاكتشاف: {detectionAr[s.detection]} ·{" "}
              {ROLES.map(([r, l]) => `${l}: ${colLetter(s.columns[r])}`).join(" · ")} — {s.items} فقرة، {s.headings} عنوان،{" "}
              {s.skipped} صف مُتجاهل
            </div>
          ))}
          {preview.layout.xml ? (
            <div className="mb-2 rounded-lg bg-surface p-3 text-xs text-navy/80 dark:bg-white/5 dark:text-white/80" dir="ltr">
              item: &lt;{preview.layout.xml.itemTag}&gt; · group: &lt;{preview.layout.xml.groupTag ?? "—"}&gt; ·{" "}
              {Object.entries(preview.layout.xml.fields)
                .map(([k, v]) => `${k}=${v}`)
                .join(" · ")}
            </div>
          ) : null}
          {preview.warnings.map((w) => (
            <p key={w} className="text-xs text-warning">
              ⚠ {w}
            </p>
          ))}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[720px] text-xs">
              <thead>
                <tr className="text-navy/50 dark:text-white/50">
                  <th className="p-2 text-start font-medium">الموقع الأصلي</th>
                  <th className="p-2 text-start font-medium">الرقم</th>
                  <th className="p-2 text-start font-medium">الوصف</th>
                  <th className="p-2 text-center font-medium">الوحدة</th>
                  <th className="p-2 text-end font-medium">الكمية</th>
                  <th className="p-2 text-end font-medium">السعر</th>
                  <th className="p-2 text-center font-medium">التصنيف</th>
                </tr>
              </thead>
              <tbody>
                {preview.items.slice(0, 40).map((it) => (
                  <tr key={it.sourceRef} className="border-t border-navy/5 align-top dark:border-white/10">
                    <td className="p-2 text-navy/50 dark:text-white/50">{it.path.join(" › ")}</td>
                    <td className="p-2 tabular-nums">{it.code}</td>
                    <td className="p-2 text-navy dark:text-white">{it.description}</td>
                    <td className="p-2 text-center">{it.unit}</td>
                    <td className="p-2 text-end tabular-nums">{fmt(it.quantity)}</td>
                    <td className="p-2 text-end tabular-nums">{fmt(it.rate)}</td>
                    <td className="p-2">
                      <span className="flex items-center justify-center gap-1 whitespace-nowrap">
                        <ConfidenceDot level={it.confidence} size={10} />
                        {it.subchapterCode ?? "غير مصنّف"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.itemCount > 40 ? (
              <p className="p-2 text-xs text-navy/40">عرض 40 من {preview.itemCount}</p>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* ---- stored documents ---- */}
      <h2 className="mb-3 mt-8 text-sm font-semibold text-navy dark:text-white">الجداول المستوردة</h2>
      <div className="overflow-x-auto rounded-card bg-white shadow-sm dark:bg-navy-dark">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-navy/50 dark:text-white/50">
              <th className="p-3 text-start font-medium">الجدول</th>
              <th className="p-3 text-start font-medium">المشروع</th>
              <th className="p-3 text-center font-medium">الصيغة</th>
              <th className="p-3 text-end font-medium">الفقرات</th>
              <th className="p-3 text-end font-medium">المبلغ</th>
              <th className="p-3 text-end font-medium">التاريخ</th>
            </tr>
          </thead>
          <tbody>
            {docs.map((d) => (
              <tr key={d.id} className="border-t border-navy/5 dark:border-white/10">
                <td className="p-3">
                  <Link href={`/boq/${d.id}`} className="font-semibold text-navy hover:text-gold dark:text-white">
                    {d.name}
                  </Link>
                </td>
                <td className="p-3 text-navy/60 dark:text-white/60">{d.project.nameAr}</td>
                <td className="p-3 text-center text-xs">{d.format}</td>
                <td className="p-3 text-end tabular-nums">{d.itemCount}</td>
                <td className="p-3 text-end tabular-nums">{fmt(d.totalAmount, 0)}</td>
                <td className="p-3 text-end text-xs text-navy/50 dark:text-white/50">{d.createdAt.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {docs.length === 0 ? <p className="p-4 text-sm text-navy/50">لم يُستورد أي جدول بعد.</p> : null}
      </div>
    </main>
  );
}
