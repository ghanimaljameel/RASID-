"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  api,
  type EarnedValue,
  type ObservationRow,
  type Project,
  type SosRow,
  type Summary,
} from "../../../lib/api";
import { useRequireAuth } from "../../../lib/useRequireAuth";
import { ThemeToggle } from "../../../components/ThemeToggle";

// Demo month — the seeded earned-value period (spec §13).
const PERIOD = "2026-06";

const levelColor: Record<"ok" | "info" | "warn" | "danger", string> = {
  ok: "#2E7D32",
  info: "#1A3A6B",
  warn: "#B26A00",
  danger: "#B3261E",
};

export default function DashboardPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const ready = useRequireAuth();
  const [project, setProject] = useState<Project | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [ev, setEv] = useState<EarnedValue | null>(null);
  const [obs, setObs] = useState<ObservationRow[]>([]);
  const [sos, setSos] = useState<SosRow[]>([]);

  useEffect(() => {
    if (!ready) return;
    (async () => {
      const [p, s, e, o, so] = await Promise.all([
        api.project(id),
        api.summary(id),
        api.earnedValue(id, PERIOD),
        api.observations(id),
        api.sos(id),
      ]);
      setProject(p);
      setSummary(s);
      setEv(e);
      setObs(o);
      setSos(so);
    })().catch(() => undefined);
  }, [ready, id]);

  if (!ready) return null;

  const maxHours = Math.max(1, ...(ev?.zones.map((z) => z.hours) ?? [1]));

  return (
    <main className="mx-auto max-w-5xl p-6">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <Link href="/" className="text-sm text-gold">
            ← المشاريع
          </Link>
          <h1 className="text-2xl font-bold text-navy dark:text-white">
            {project?.nameAr ?? "…"}
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/notifications" className="text-sm text-gold">
            الإشعارات
          </Link>
          <Link href={`/projects/${id}/reports`} className="text-sm text-gold">
            التقارير
          </Link>
          <Link href="/boq" className="text-sm text-gold">
            جداول الكميات
          </Link>
          <Link href={`/projects/${id}/documents`} className="text-sm text-gold">
            المستندات
          </Link>
          <Link href={`/projects/${id}/logs`} className="text-sm text-gold">
            اليومية
          </Link>
          <ThemeToggle />
        </div>
      </header>

      {/* KPI cards */}
      <section className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi
          label="العمّال في الموقع"
          value={summary ? summary.workersOnSite.toLocaleString("en") : "—"}
        />
        <Kpi
          label="الإنجاز المُتحقّق"
          value={summary ? `${summary.progress.verifiedPct}%` : "—"}
          hint={summary ? `المخطط ${summary.progress.plannedPct}%` : undefined}
        />
        <Kpi label="بنود سلامة مفتوحة" value={summary?.safety.openItems ?? "—"} />
        <Kpi
          label="متوسط زمن الاستجابة"
          value={
            summary?.avgIncidentResponseSeconds != null
              ? fmtDuration(summary.avgIncidentResponseSeconds)
              : "—"
          }
        />
      </section>

      {/* Zones — verified vs planned */}
      <h2 className="mb-3 text-sm font-semibold text-navy dark:text-white">المناطق — الإنجاز</h2>
      <section className="mb-8 space-y-3">
        {ev?.zones.map((z) => (
          <div key={z.zoneId} className="rounded-card bg-white p-4 shadow-sm dark:bg-navy-dark">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-semibold text-navy dark:text-white">{z.nameAr}</span>
              <LeiBadge lei={z.lei} />
            </div>
            <ProgressBar verified={z.verifiedPct} planned={z.plannedPct} />
            <div className="mt-1 flex justify-between text-xs text-navy/60">
              <span>المُتحقّق {z.verifiedPct}%</span>
              <span>المخطط {z.plannedPct}%</span>
            </div>
            <p className="mt-2 flex items-start gap-2 text-xs">
              <span
                className="mt-1 inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: levelColor[z.insight.level] }}
                aria-hidden
              />
              <span className="text-navy/80">{z.insight.textAr}</span>
            </p>
          </div>
        ))}
        {!ev?.zones.length ? (
          <p className="text-sm text-navy/50">لا توجد بيانات إنجاز.</p>
        ) : null}
      </section>

      {/* Earned value: hours consumed vs verified output */}
      <h2 className="mb-3 text-sm font-semibold text-navy dark:text-white">
        القيمة المكتسبة — الساعات مقابل الإنجاز ({ev?.period ?? PERIOD})
      </h2>
      <section className="mb-8 overflow-x-auto rounded-card bg-white p-4 shadow-sm dark:bg-navy-dark">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="text-navy/50">
              <th className="pb-2 text-start font-medium">المنطقة</th>
              <th className="pb-2 text-start font-medium">ساعات العمل</th>
              <th className="pb-2 text-center font-medium">المُتحقّق</th>
              <th className="pb-2 text-center font-medium">LEI</th>
            </tr>
          </thead>
          <tbody>
            {ev?.zones.map((z) => (
              <tr key={z.zoneId} className="border-t border-navy/5">
                <td className="py-2 font-medium text-navy">{z.nameAr}</td>
                <td className="py-2">
                  <div className="flex items-center gap-2">
                    <div className="h-3 flex-1 rounded-full bg-surface">
                      <div
                        className="h-3 rounded-full bg-navy"
                        style={{ width: `${(z.hours / maxHours) * 100}%` }}
                      />
                    </div>
                    <span className="tabular-nums text-navy/70">
                      {z.hours.toLocaleString("en")}
                    </span>
                  </div>
                </td>
                <td className="py-2 text-center tabular-nums text-navy">{z.verifiedPct}%</td>
                <td className="py-2 text-center">
                  <LeiBadge lei={z.lei} compact />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-navy/10 font-semibold text-navy">
              <td className="pt-2">الإجمالي</td>
              <td className="pt-2 tabular-nums">
                {ev?.totalHours.toLocaleString("en") ?? "—"}
              </td>
              <td />
              <td />
            </tr>
          </tfoot>
        </table>
      </section>

      {/* Safety feed */}
      <h2 className="mb-3 text-sm font-semibold text-navy dark:text-white">تغذية السلامة</h2>
      <section className="space-y-2">
        {sos.slice(0, 3).map((s) => (
          <FeedRow
            key={s.id}
            color={levelColor.danger}
            title="نداء استغاثة"
            meta={`${new Date(s.raisedAt).toLocaleDateString("ar")} · ${
              s.responseSeconds != null ? fmtDuration(s.responseSeconds) : s.status
            }`}
          />
        ))}
        {obs.slice(0, 6).map((o) => (
          <FeedRow
            key={o.id}
            color={o.severity === "HIGH" ? levelColor.danger : o.severity === "MEDIUM" ? levelColor.warn : levelColor.info}
            title={`${o.number} · ${o.description ?? o.type}`}
            meta={`${o.status} · ${new Date(o.createdAt).toLocaleDateString("ar")}`}
          />
        ))}
        {!obs.length && !sos.length ? (
          <p className="text-sm text-navy/50">لا أحداث سلامة.</p>
        ) : null}
      </section>
    </main>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-card bg-white p-4 shadow-sm dark:bg-navy-dark">
      <div className="text-xs text-navy/60">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums text-navy dark:text-white">{value}</div>
      {hint ? <div className="mt-0.5 text-xs text-gold">{hint}</div> : null}
    </div>
  );
}

/** Verified fill (navy) with a planned target marker on the same 0–100 track. */
function ProgressBar({ verified, planned }: { verified: number; planned: number }) {
  return (
    <div className="relative h-4 w-full rounded-full bg-surface" role="img"
      aria-label={`verified ${verified}% of planned ${planned}%`}>
      <div className="h-4 rounded-full bg-navy" style={{ width: `${verified}%` }} />
      <div
        className="absolute top-[-2px] h-6 w-[2px] bg-gold"
        style={{ insetInlineStart: `${planned}%` }}
        aria-hidden
      />
    </div>
  );
}

function LeiBadge({ lei, compact }: { lei: number | null; compact?: boolean }) {
  if (lei == null) return <span className="text-xs text-navy/40">—</span>;
  const color = lei >= 1 ? "#2E7D32" : lei >= 0.9 ? "#B26A00" : "#B3261E";
  const label = lei >= 1 ? "على الخطة" : lei >= 0.9 ? "متأخر قليلاً" : "متأخر";
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"
      style={{ color, backgroundColor: `${color}1a` }}
    >
      {lei.toFixed(2)}
      {!compact ? <span className="font-normal">· {label}</span> : null}
    </span>
  );
}

function FeedRow({ color, title, meta }: { color: string; title: string; meta: string }) {
  return (
    <div className="flex items-center gap-3 rounded-card bg-white p-3 shadow-sm dark:bg-navy-dark">
      <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden />
      <span className="flex-1 truncate text-sm text-navy dark:text-white">{title}</span>
      <span className="shrink-0 text-xs text-navy/50">{meta}</span>
    </div>
  );
}

function fmtDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}
