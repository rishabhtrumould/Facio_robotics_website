import type { Metadata } from "next";
import Explorer from "@/components/marketplace/Explorer";
import { fmtMoney, marketplace, sum } from "@/lib/marketplace";

const { apps, stats, focusMarkets, methodology } = marketplace;

const doableYes = apps.filter((a) => a.doable === "Y");
const openDangerDoable = apps.filter((a) => a.open && a.doable === "Y" && a.danger !== "L");
const KIND: Record<string, string> = {
  "Sourced, independently checked": "Sourced and checked",
  "Share estimated, total sourced": "Total sourced, share estimated",
  "Corrected by validator": "Corrected after review",
  Estimate: "Estimate",
  Recalled: "Unverified estimate",
};

const automated = sum(apps, (a) => a.automatedM);
const total = sum(apps, (a) => a.marketM);

export const metadata: Metadata = {
  title: "Physical AI Marketplace",
  description: `${fmtMoney(total)} of US physical labor across ${apps.length} applications in ${stats.industryCount} industries: market size, danger, and what robots can do today.`,
  openGraph: {
    title: "The Physical AI Marketplace · Facio Robotics",
    description: `Every physical job in America, sized and scored: ${fmtMoney(total)} of labor, ${apps.length} applications, ${stats.industryCount} industries.`,
  },
};

function Stat({ value, label, sub }: { value: string; label: string; sub: string }) {
  return (
    <div className="flex flex-col gap-2 border-t border-ink/15 pt-5">
      <span className="font-display text-4xl font-bold tracking-tight tabular sm:text-5xl">{value}</span>
      <span className="font-medium">{label}</span>
      <span className="text-sm text-ink/60">{sub}</span>
    </div>
  );
}

export default function MarketplacePage() {
  const focusMax = Math.max(...focusMarkets.map((m) => m.laborB));
  return (
    <>
      {/* hero */}
      <section className="relative overflow-hidden bg-mint">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #0b0b0b 1px, transparent 1px), linear-gradient(to bottom, #0b0b0b 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage: "radial-gradient(ellipse at 70% 20%, black, transparent 70%)",
          }}
        />
        <div className="relative mx-auto max-w-7xl px-5 pb-16 pt-20 sm:px-8 sm:pb-20 sm:pt-28">
          <p className="text-sm font-semibold uppercase tracking-[0.14em]">The Physical AI Marketplace</p>
          <h1 className="mt-5 max-w-5xl font-display text-5xl font-bold leading-[1.02] tracking-tight sm:text-7xl">
            Every physical job in America, sized for robots.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-ink/70 sm:text-xl">
            We mapped {apps.length} applications of physical labor across {stats.industryCount} US industries: what
            each costs, how dangerous it is, whether a robot can do it today, and who is already trying.
          </p>
          <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <Stat value={fmtMoney(total)} label="US physical labor a year" sub={`${stats.totalWorkers} workers`} />
            <Stat
              value={fmtMoney(sum(doableYes, (a) => a.marketM))}
              label="Robot-doable today"
              sub="Same motion, similar items, known places"
            />
            <Stat
              value={fmtMoney(sum(openDangerDoable, (a) => a.marketM))}
              label="Dangerous, doable and open"
              sub={`${openDangerDoable.length} applications with no mobile robot doing them`}
            />
            <Stat
              value={String(stats.occShare)}
              label="Done by robots today"
              sub={`About ${fmtMoney(automated)} of the total`}
            />
          </div>
        </div>
      </section>

      <Explorer />

      {/* five focus markets */}
      <section className="border-t border-line bg-paper">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-teal">Hazardous handling</p>
            <h2 className="mt-3 font-display text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              Five markets, up close.
            </h2>
            <p className="mt-4 text-lg text-mute">
              Biohazards, sharps, deep cold and heat. We sized five hazardous-handling markets one level deeper: total
              labor, and the share a mobile robot with hands could take on.
            </p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            {focusMarkets.map((m) => (
              <article key={m.name} className="flex flex-col rounded-2xl border border-line bg-white p-6">
                <h3 className="font-display text-lg font-semibold leading-snug">{m.name}</h3>
                <span className="mt-2 self-start rounded-full bg-mint px-2.5 py-0.5 text-xs font-semibold">{m.status}</span>
                <div className="mt-8 space-y-3">
                  <div>
                    <div className="flex justify-between text-xs text-mute">
                      <span>Labor</span>
                      <span className="tabular">${m.laborB}B</span>
                    </div>
                    <div className="mt-1 h-2 rounded-r bg-ink/15" style={{ width: `${(m.laborB / focusMax) * 100}%` }} />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-mute">
                      <span>Robot-addressable</span>
                      <span className="tabular">${m.addressableB}B</span>
                    </div>
                    <div className="mt-1 h-2 rounded-r bg-teal" style={{ width: `${(m.addressableB / focusMax) * 100}%` }} />
                  </div>
                </div>
                <p className="mt-auto pt-6 font-display text-3xl font-bold tabular">${m.addressableB}B</p>
                <p className="text-xs text-mute">addressable a year</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* methodology */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-teal">Methodology</p>
            <h2 className="mt-3 font-display text-4xl font-bold leading-tight tracking-tight">How we sized it.</h2>
            <p className="mt-4 text-mute">
              Labor spend = US headcount × average wage × a loaded-cost factor for benefits (1.24–1.43, from BLS
              Employer Costs for Employee Compensation). Headcounts and wages come from BLS Occupational Employment and
              Wage Statistics where available. Danger and robot-doability ratings, and the share of each occupation
              doing a given task, are Facio estimates that we are validating with time studies on site.
            </p>
            <dl className="mt-8 space-y-4 text-sm">
              <div>
                <dt className="font-semibold">Danger</dt>
                <dd className="text-mute">High: can kill or maim. Medium: routine injury. Low: little physical risk.</dd>
              </div>
              <div>
                <dt className="font-semibold">Robot-doable</dt>
                <dd className="text-mute">
                  Yes: same motion, similar items, known places. Partly: repeatable core with irregular parts. No:
                  unstructured work.
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Open</dt>
                <dd className="text-mute">No mobile robot is doing this commercially today.</dd>
              </div>
            </dl>
            <p className="mt-8 text-xs text-mute">Last updated {new Date(marketplace.updated).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.</p>
          </div>
          <div className="space-y-6">
            <div className="rounded-2xl border border-line p-6">
              <h3 className="font-display text-lg font-semibold">How we checked it</h3>
              <ul className="mt-4 space-y-3 text-sm text-mute">
                {methodology.validation.slice(0, 2).map((v) => (
                  <li key={v} className="flex gap-3">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-teal" aria-hidden />
                    <span>{v}</span>
                  </li>
                ))}
              </ul>
            </div>
            <details className="group rounded-2xl border border-line p-6">
              <summary className="flex cursor-pointer list-none items-center justify-between font-display text-lg font-semibold">
                Key assumptions ({methodology.keyAssumptions.length})
                <span className="text-mute transition-transform group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <ul className="mt-4 divide-y divide-line text-sm">
                {methodology.keyAssumptions.map((k, i) => (
                  <li key={i} className="py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-medium">{k.item}</span>
                      <span className="text-xs text-mute">{KIND[k.kind] ?? k.kind}</span>
                    </div>
                    <p className="mt-1 text-mute">{k.assumption}</p>
                  </li>
                ))}
              </ul>
            </details>
          </div>
        </div>
      </section>
    </>
  );
}
