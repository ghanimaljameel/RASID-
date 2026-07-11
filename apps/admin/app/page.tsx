import { Card } from "@rasid/ui";
import { dictionaries } from "@rasid/i18n";

const t = dictionaries.ar;

export default function AdminHome() {
  return (
    <main className="mx-auto max-w-4xl p-6">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-navy">{t.app.name} — Admin</h1>
        <p className="text-sm text-navy/60">
          إدارة المؤسسات والمشاريع والمستخدمين
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="Organizations">
          <p className="text-sm text-navy/60">Org / project / user CRUD — M1.</p>
        </Card>
        <Card title="Seed demo">
          <p className="text-sm text-navy/60">
            Reproducible demo world (§13) — wired per milestone.
          </p>
        </Card>
      </div>

      <p className="mt-8 text-xs text-navy/50">
        RASID Admin — skeleton (M0).
      </p>
    </main>
  );
}
