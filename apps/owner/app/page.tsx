"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, clearToken, type Project } from "../lib/api";
import { useRequireAuth } from "../lib/useRequireAuth";
import { dictionaries } from "@rasid/i18n";

const t = dictionaries.ar;

export default function OverviewPage() {
  const ready = useRequireAuth();
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);

  useEffect(() => {
    if (ready) api.projects().then(setProjects).catch(() => undefined);
  }, [ready]);

  if (!ready) return null;

  return (
    <main className="mx-auto max-w-4xl p-6">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">{t.app.name}</h1>
          <p className="text-sm text-navy/60">{t.app.tagline}</p>
        </div>
        <button
          onClick={() => {
            clearToken();
            router.replace("/login");
          }}
          className="text-sm text-gold"
        >
          خروج
        </button>
      </header>

      <Link
        href="/boq"
        className="mb-6 flex items-center justify-between rounded-card bg-navy p-4 text-white shadow-sm"
      >
        <div>
          <div className="font-semibold">جداول الكميات — i-BoQ</div>
          <div className="text-xs text-white/70">استيراد وتصنيف وبحث موحّد في جداول كميات كل المشاريع</div>
        </div>
        <span className="text-sm text-gold">فتح ←</span>
      </Link>

      <h2 className="mb-3 text-sm font-semibold text-navy">المشاريع</h2>
      <ul className="space-y-2">
        {projects.map((p) => (
          <li key={p.id}>
            <Link
              href={`/projects/${p.id}`}
              className="flex items-center justify-between rounded-card bg-white p-4 shadow-sm hover:bg-white/70"
            >
              <div>
                <div className="font-semibold text-navy">{p.nameAr}</div>
                <div className="text-xs text-navy/50">{p.code}</div>
              </div>
              <span className="text-sm text-gold">لوحة المتابعة ←</span>
            </Link>
          </li>
        ))}
        {projects.length === 0 ? (
          <li className="text-sm text-navy/50">لا توجد مشاريع.</li>
        ) : null}
      </ul>
    </main>
  );
}
