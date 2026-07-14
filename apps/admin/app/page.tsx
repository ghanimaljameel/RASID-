"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, clearToken, type Project } from "../lib/api";
import { useRequireAuth } from "../lib/useRequireAuth";

export default function ProjectsPage() {
  const ready = useRequireAuth();
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [form, setForm] = useState({ name: "", nameAr: "", code: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setProjects(await api.projects());
    } catch {
      setError("تعذّر تحميل المشاريع");
    }
  }

  useEffect(() => {
    if (ready) void load();
  }, [ready]);

  if (!ready) return null;

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.createProject(form);
      setForm({ name: "", nameAr: "", code: "" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر إنشاء المشروع");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl p-6">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-navy">المشاريع</h1>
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

      <form onSubmit={onCreate} className="mb-6 rounded-card bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-navy">مشروع جديد</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            placeholder="الاسم (EN)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-lg border border-navy/20 px-3 py-2"
            required
          />
          <input
            placeholder="الاسم (AR)"
            value={form.nameAr}
            onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
            className="rounded-lg border border-navy/20 px-3 py-2"
            required
          />
          <input
            placeholder="الرمز"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            className="rounded-lg border border-navy/20 px-3 py-2"
            required
          />
        </div>
        {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
        <button
          disabled={busy}
          className="mt-3 rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          إضافة
        </button>
      </form>

      <ul className="space-y-2">
        {projects.map((p) => (
          <li key={p.id}>
            <Link
              href={`/projects/${p.id}`}
              className="flex items-center justify-between rounded-card bg-white p-4 shadow-sm hover:bg-surface"
            >
              <div>
                <div className="font-semibold text-navy">{p.nameAr}</div>
                <div className="text-xs text-navy/50">
                  {p.name} · {p.code}
                </div>
              </div>
              <span className="rounded-full bg-navy/10 px-2 py-0.5 text-xs text-navy">
                {p.status}
              </span>
            </Link>
          </li>
        ))}
        {projects.length === 0 ? (
          <li className="text-sm text-navy/50">لا توجد مشاريع بعد.</li>
        ) : null}
      </ul>
    </main>
  );
}
