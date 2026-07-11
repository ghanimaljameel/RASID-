"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  api,
  type CrewMember,
  type Project,
  type Summary,
  type Task,
  type User,
  type Zone,
} from "../../../lib/api";
import { useRequireAuth } from "../../../lib/useRequireAuth";

export default function ProjectDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const { id } = params;
  const ready = useRequireAuth();

  const [project, setProject] = useState<Project | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [zones, setZones] = useState<Zone[]>([]);
  const [crew, setCrew] = useState<CrewMember[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    try {
      const [p, s, z, c, t, u] = await Promise.all([
        api.project(id),
        api.summary(id),
        api.zones(id),
        api.crew(id),
        api.tasks(id),
        api.users(),
      ]);
      setProject(p);
      setSummary(s);
      setZones(z);
      setCrew(c);
      setTasks(t);
      setUsers(u);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر التحميل");
    }
  }

  useEffect(() => {
    if (ready) void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, id]);

  if (!ready) return null;

  return (
    <main className="mx-auto max-w-4xl p-6">
      <Link href="/" className="text-sm text-gold">
        ← المشاريع
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-navy">
        {project?.nameAr ?? "…"}
      </h1>
      {summary ? (
        <p className="mb-6 text-sm text-navy/60">
          {summary.zones} مناطق · {summary.crew} عمال · {summary.tasks.total} مهمة
          ({summary.tasks.verified} مدققة)
        </p>
      ) : null}
      {error ? <p className="mb-4 text-sm text-danger">{error}</p> : null}

      <div className="grid gap-6 md:grid-cols-2">
        <ZonesSection projectId={id} zones={zones} onChange={loadAll} />
        <CrewSection projectId={id} crew={crew} zones={zones} onChange={loadAll} />
      </div>

      <TasksSection
        projectId={id}
        tasks={tasks}
        zones={zones}
        users={users}
        onChange={loadAll}
      />
    </main>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-card bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-sm font-semibold text-navy">{title}</h2>
      {children}
    </section>
  );
}

function ZonesSection({
  projectId,
  zones,
  onChange,
}: {
  projectId: string;
  zones: Zone[];
  onChange: () => void;
}) {
  const [form, setForm] = useState({ name: "", nameAr: "" });
  return (
    <Panel title="المناطق">
      <ul className="mb-3 space-y-1 text-sm">
        {zones.map((z) => (
          <li key={z.id} className="flex justify-between">
            <span className="text-navy">{z.nameAr}</span>
            <span className="text-navy/40">{z.name}</span>
          </li>
        ))}
        {zones.length === 0 ? <li className="text-navy/50">لا مناطق</li> : null}
      </ul>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await api.createZone(projectId, form);
          setForm({ name: "", nameAr: "" });
          onChange();
        }}
        className="flex gap-2"
      >
        <input
          placeholder="AR"
          value={form.nameAr}
          onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
          className="w-full rounded-lg border border-navy/20 px-2 py-1 text-sm"
          required
        />
        <input
          placeholder="EN"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="w-full rounded-lg border border-navy/20 px-2 py-1 text-sm"
          required
        />
        <button className="rounded-lg bg-navy px-3 text-sm text-white">+</button>
      </form>
    </Panel>
  );
}

function CrewSection({
  projectId,
  crew,
  zones,
  onChange,
}: {
  projectId: string;
  crew: CrewMember[];
  zones: Zone[];
  onChange: () => void;
}) {
  const [form, setForm] = useState({ fullName: "", trade: "", zoneId: "" });
  return (
    <Panel title="الطاقم">
      <ul className="mb-3 space-y-1 text-sm">
        {crew.map((c) => (
          <li key={c.id} className="flex justify-between">
            <span className="text-navy">{c.fullName}</span>
            <span className="text-navy/40">{c.trade}</span>
          </li>
        ))}
        {crew.length === 0 ? <li className="text-navy/50">لا عمّال</li> : null}
      </ul>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await api.createCrew(projectId, {
            fullName: form.fullName,
            trade: form.trade,
            zoneId: form.zoneId || undefined,
          });
          setForm({ fullName: "", trade: "", zoneId: "" });
          onChange();
        }}
        className="flex flex-wrap gap-2"
      >
        <input
          placeholder="الاسم"
          value={form.fullName}
          onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          className="w-full rounded-lg border border-navy/20 px-2 py-1 text-sm"
          required
        />
        <input
          placeholder="المهنة"
          value={form.trade}
          onChange={(e) => setForm({ ...form, trade: e.target.value })}
          className="flex-1 rounded-lg border border-navy/20 px-2 py-1 text-sm"
          required
        />
        <select
          value={form.zoneId}
          onChange={(e) => setForm({ ...form, zoneId: e.target.value })}
          className="rounded-lg border border-navy/20 px-2 py-1 text-sm"
        >
          <option value="">بلا منطقة</option>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.nameAr}
            </option>
          ))}
        </select>
        <button className="rounded-lg bg-navy px-3 text-sm text-white">+</button>
      </form>
    </Panel>
  );
}

function TasksSection({
  projectId,
  tasks,
  zones,
  users,
  onChange,
}: {
  projectId: string;
  tasks: Task[];
  zones: Zone[];
  users: User[];
  onChange: () => void;
}) {
  const foremen = users.filter((u) => u.role === "FOREMAN");
  const [form, setForm] = useState({
    title: "",
    titleAr: "",
    zoneId: "",
    assigneeId: "",
  });

  const badge: Record<Task["status"], string> = {
    OPEN: "bg-navy/10 text-navy",
    DONE: "bg-warning/10 text-warning",
    VERIFIED: "bg-success/10 text-success",
  };

  return (
    <section className="mt-6 rounded-card bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-sm font-semibold text-navy">المهام</h2>
      <ul className="mb-4 space-y-2 text-sm">
        {tasks.map((t) => (
          <li
            key={t.id}
            className="flex items-center justify-between rounded-lg border border-navy/10 p-2"
          >
            <div>
              <div className="text-navy">{t.titleAr}</div>
              <div className="text-xs text-navy/40">{t.zone.nameAr}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 text-xs ${badge[t.status]}`}>
                {t.status}
              </span>
              {t.status === "DONE" ? (
                <button
                  onClick={async () => {
                    await api.verifyTask(t.id);
                    onChange();
                  }}
                  className="rounded-lg bg-success px-2 py-1 text-xs text-white"
                >
                  تدقيق
                </button>
              ) : null}
            </div>
          </li>
        ))}
        {tasks.length === 0 ? <li className="text-navy/50">لا مهام</li> : null}
      </ul>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await api.createTask(projectId, form);
          setForm({ title: "", titleAr: "", zoneId: "", assigneeId: "" });
          onChange();
        }}
        className="grid gap-2 sm:grid-cols-2"
      >
        <input
          placeholder="العنوان (AR)"
          value={form.titleAr}
          onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
          className="rounded-lg border border-navy/20 px-2 py-1 text-sm"
          required
        />
        <input
          placeholder="Title (EN)"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="rounded-lg border border-navy/20 px-2 py-1 text-sm"
          required
        />
        <select
          value={form.zoneId}
          onChange={(e) => setForm({ ...form, zoneId: e.target.value })}
          className="rounded-lg border border-navy/20 px-2 py-1 text-sm"
          required
        >
          <option value="">اختر منطقة</option>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.nameAr}
            </option>
          ))}
        </select>
        <select
          value={form.assigneeId}
          onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}
          className="rounded-lg border border-navy/20 px-2 py-1 text-sm"
          required
        >
          <option value="">اختر فورمن</option>
          {foremen.map((u) => (
            <option key={u.id} value={u.id}>
              {u.fullNameAr}
            </option>
          ))}
        </select>
        <button className="rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white sm:col-span-2">
          إضافة مهمة
        </button>
      </form>
    </section>
  );
}
