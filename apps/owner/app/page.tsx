import { StatCard } from "@rasid/ui";
import { dictionaries } from "@rasid/i18n";

const t = dictionaries.ar;

export default function OverviewPage() {
  return (
    <main className="mx-auto max-w-5xl p-6">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-navy">{t.app.name}</h1>
        <p className="text-sm text-navy/60">{t.app.tagline}</p>
      </header>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label={t.nav.overview} value="—" hint="M0" />
        <StatCard label={t.nav.progress} value="—" hint="M0" />
        <StatCard label={t.nav.safety} value="—" hint="M0" />
        <StatCard label={t.nav.reports} value="—" hint="M0" />
      </section>

      <p className="mt-8 text-xs text-navy/50">
        RASID Owner — skeleton (M0). Live KPIs, earned-value and safety feed
        arrive in later milestones.
      </p>
    </main>
  );
}
