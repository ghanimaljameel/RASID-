"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type NotificationRow } from "../../lib/api";
import { useRequireAuth } from "../../lib/useRequireAuth";

export default function NotificationsPage() {
  const ready = useRequireAuth();
  const [rows, setRows] = useState<NotificationRow[]>([]);

  async function load() {
    setRows(await api.notifications());
  }

  useEffect(() => {
    if (ready) load().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (!ready) return null;

  const unread = rows.filter((r) => !r.readAt).length;

  return (
    <main className="mx-auto max-w-2xl p-6">
      <Link href="/" className="text-sm text-gold">
        ← الرئيسية
      </Link>
      <div className="mb-4 mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-navy dark:text-white">
          الإشعارات {unread > 0 ? `(${unread})` : ""}
        </h1>
        {unread > 0 ? (
          <button
            onClick={async () => {
              await api.markAllRead();
              await load();
            }}
            className="text-sm text-gold"
          >
            تعليم الكل كمقروء
          </button>
        ) : null}
      </div>

      <ul className="space-y-2">
        {rows.map((r) => (
          <li
            key={r.id}
            className={`rounded-card bg-white p-4 shadow-sm dark:bg-navy-dark ${
              r.readAt ? "opacity-60" : ""
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-semibold text-navy dark:text-white">
                  {r.titleAr}
                </div>
                <p className="mt-1 text-sm text-navy/70 dark:text-white/70">
                  {r.bodyAr}
                </p>
                <div className="mt-1 text-xs text-navy/40 dark:text-white/40">
                  {new Date(r.createdAt).toLocaleString("ar")}
                </div>
              </div>
              {!r.readAt ? (
                <button
                  onClick={async () => {
                    await api.markRead(r.id);
                    await load();
                  }}
                  className="shrink-0 rounded-full bg-navy/10 px-2 py-0.5 text-xs text-navy dark:bg-white/10 dark:text-white"
                >
                  تعليم كمقروء
                </button>
              ) : null}
            </div>
          </li>
        ))}
        {rows.length === 0 ? (
          <li className="rounded-card bg-white p-6 text-center text-sm text-navy/50 shadow-sm dark:bg-navy-dark dark:text-white/50">
            لا إشعارات بعد — ستظهر هنا الموافقات والتنبيهات والتقارير.
          </li>
        ) : null}
      </ul>
    </main>
  );
}
