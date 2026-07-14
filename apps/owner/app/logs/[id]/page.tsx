"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, type DailyLogDetail } from "../../../lib/api";
import { useRequireAuth } from "../../../lib/useRequireAuth";

const statusAr: Record<string, string> = {
  DRAFT: "مسودة",
  SUBMITTED: "مُرسلة",
  APPROVED: "معتمدة",
  RETURNED: "مُعادة",
};

export default function LogDetailPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const ready = useRequireAuth();
  const router = useRouter();
  const [log, setLog] = useState<DailyLogDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      setLog(await api.log(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر التحميل");
    }
  }

  useEffect(() => {
    if (ready) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, id]);

  if (!ready) return null;

  async function onApprove() {
    setBusy(true);
    try {
      await api.approve(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر الاعتماد");
    } finally {
      setBusy(false);
    }
  }

  async function onReturn() {
    const reason = window.prompt("سبب الإعادة؟");
    if (!reason) return;
    setBusy(true);
    try {
      await api.returnLog(id, reason);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر الإرجاع");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl p-6">
      <button onClick={() => router.back()} className="text-sm text-gold">
        ← رجوع
      </button>

      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}

      {log ? (
        <>
          <div className="mt-2 flex items-center justify-between">
            <h1 className="text-2xl font-bold text-navy">
              {new Date(log.date).toLocaleDateString("ar")}
            </h1>
            <span className="rounded-full bg-navy/10 px-3 py-1 text-sm text-navy">
              {statusAr[log.status]}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat label="عدد العمال" value={log.headcount} />
            {log.weather ? (
              <Stat label="الطقس" value={`${log.weather.tempC}°`} />
            ) : null}
            <Stat label="الصور" value={log.photos.length} />
          </div>

          {log.workDoneAr ? (
            <div className="mt-4 rounded-card bg-white p-4 shadow-sm">
              <div className="mb-1 text-xs text-navy/50">العمل المنجز</div>
              <p className="text-navy">{log.workDoneAr}</p>
            </div>
          ) : null}

          {log.returnReason ? (
            <p className="mt-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">
              سبب الإعادة: {log.returnReason}
            </p>
          ) : null}

          {log.photos.length > 0 ? (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {log.photos.map((p) =>
                p.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={p.id}
                    src={p.url}
                    alt={p.caption ?? "photo"}
                    className="aspect-square w-full rounded-lg object-cover"
                  />
                ) : null,
              )}
            </div>
          ) : (
            <p className="mt-4 text-sm text-navy/50">لا صور.</p>
          )}

          {log.status === "SUBMITTED" ? (
            <div className="mt-6 flex gap-3">
              <button
                onClick={onApprove}
                disabled={busy}
                className="flex-1 rounded-lg bg-success py-2 font-medium text-white disabled:opacity-50"
              >
                اعتماد
              </button>
              <button
                onClick={onReturn}
                disabled={busy}
                className="flex-1 rounded-lg bg-warning py-2 font-medium text-white disabled:opacity-50"
              >
                إعادة
              </button>
            </div>
          ) : null}
        </>
      ) : (
        <p className="mt-6 text-navy/50">…</p>
      )}
      <Link href="/" className="mt-6 block text-sm text-gold">
        الصفحة الرئيسية
      </Link>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-card bg-white p-3 text-center shadow-sm">
      <div className="text-xl font-bold text-navy">{value}</div>
      <div className="text-xs text-navy/50">{label}</div>
    </div>
  );
}
