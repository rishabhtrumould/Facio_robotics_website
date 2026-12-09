import type { Metadata } from "next";
import Explorer from "@/components/marketplace/Explorer";
import { fmtMoney, fmtPrice, marketplace, sum } from "@/lib/marketplace";

const { apps, stats, focusMarkets, methodology, fitModel } = marketplace;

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
    <div className="flex flex-col gap-2 bg-paper p-6 text-left">
      <span className="font-display text-4xl font-medium tracking-tight tabular">{value}</span>
      <span className="text-sm font-medium text-ink">{label}</span>
      <span className="text-sm text-mute">{sub}</span>
    </div>
  );
}

export default function MarketplacePage() {
  const focusMax = Math.max(...focusMarkets.map((m) => m.laborB));
  return (
    <>
      {/* hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,.05) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            maskImage: "radial-gradient(ellipse 70% 60% at 50% 0%, black, transparent 75%)",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-[-260px] h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-mint/10 blur-[120px]"
        />
        <div className="relative mx-auto flex max-w-7xl flex-col items-center px-5 pb-20 pt-24 text-center sm:px-8 sm:pt-32">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-paper/60 px-3 py-1 font-mono text-xs uppercase tracking-[0.12em] text-mute">
            <span className="size-1.5 rounded-full bg-mint" aria-hidden />
            The Physical AI Marketplace
          </span>
          <h1 className="mt-8 max-w-4xl font-display text-5xl font-medium leading-[1.05] tracking-[-0.03em] sm:text-7xl">
            Every physical job in America,
            <span className="block bg-gradient-to-r from-mint to-[#8ff0c4] bg-clip-text text-transparent">sized for robots.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-mute">
            We mapped {apps.length} applications of physical labor across {stats.industryCount} US industries: what each
            costs, how dangerous it is, whether a robot can do it today, and who is already trying.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <a
              href="#explore"
              className="rounded-md bg-mint px-4 py-2 text-sm font-medium text-black transition hover:bg-mint/85"
            >
              Explore all {apps.length} applications
            </a>
            <a
              href="#methodology"
              className="rounded-md border border-line bg-paper px-4 py-2 text-sm font-medium text-ink transition hover:border-ink/40"
            >
              How we sized it
            </a>
          </div>
          <div className="mt-20 grid w-full gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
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
            <p className="font-mono text-xs uppercase tracking-[0.12em] text-mint">Hazardous handling</p>
            <h2 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight sm:text-5xl">
              Five markets, up close.
            </h2>
            <p className="mt-4 text-lg text-mute">
              Biohazards, sharps, deep cold and heat. We sized five hazardous-handling markets one level deeper: total
              labor, and the share a mobile robot with hands could take on.
            </p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            {focusMarkets.map((m) => (
              <article key={m.name} className="flex flex-col rounded-lg border border-line bg-canvas p-6">
                <h3 className="font-display text-lg font-semibold leading-snug">{m.name}</h3>
                <span className="mt-2 self-start rounded-full bg-mint px-2.5 py-0.5 text-xs font-semibold">{m.status}</span>
                <div className="mt-8 space-y-3">
                  <div>
                    <div className="flex justify-between text-xs text-mute">
                      <span>Labor</span>
                      <span className="tabular">${m.laborB}B</span>
                    </div>
                    <div className="mt-1 h-2 rounded-r bg-ink/20" style={{ width: `${(m.laborB / focusMax) * 100}%` }} />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-mute">
                      <span>Robot-addressable</span>
                      <span className="tabular">${m.addressableB}B</span>
                    </div>
                    <div className="mt-1 h-2 rounded-r bg-mint" style={{ width: `${(m.addressableB / focusMax) * 100}%` }} />
                  </div>
                </div>
                <p className="mt-auto pt-6 font-display text-3xl font-medium tabular">${m.addressableB}B</p>
                <p className="text-xs text-mute">addressable a year</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* methodology */}
      <section id="methodology" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 sm:px-8 sm:py-28">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.12em] text-mint">Methodology</p>
            <h2 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight">How we sized it.</h2>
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
            <div className="rounded-lg border border-line p-6">
              <h3 className="font-display text-lg font-semibold">How robot fit is scored</h3>
              <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm text-mute">
                <li>
                  <span className="text-ink">Labor cost per hour:</span> BLS mean wage × the BLS loaded-cost factor, over{" "}
                  {fitModel.paidHoursPerFte.toLocaleString("en-US")} paid hours a year.
                </li>
                <li>
                  <span className="text-ink">Work per site:</span> workers on the task × the share of the industry&rsquo;s
                  employment in sites with 20+ staff, ÷ the number of those sites (Census County Business Patterns 2022).
                  Farms, homes and public agencies, which the Census count leaves out, use stated estimates.
                </li>
                <li>
                  <span className="text-ink">Robot hours at a site:</span> the hours the work exists (from one weekday shift
                  to around the clock) × {Math.round(fitModel.robotAvailability * 100)}% availability ×{" "}
                  {Math.round(fitModel.robotSpeed * 100)}% of a person&rsquo;s pace × a site factor (fixed{" "}
                  {fitModel.siteFactor.fixed}, semi-fixed {fitModel.siteFactor.semi}, moving {fitModel.siteFactor.moving}{" "}
                  for time lost moving and re-mapping).
                </li>
                <li>
                  <span className="text-ink">Share a robot can take:</span> {Math.round(fitModel.coverage.Y * 100)}% of the
                  task when robot-doable, {Math.round(fitModel.coverage.P * 100)}% when partly,{" "}
                  {Math.round(fitModel.coverage.N * 100)}% when not.
                </li>
                <li>
                  <span className="text-ink">Max robot pay:</span> the labor one robot covers a year, less a{" "}
                  {Math.round(fitModel.customerSavings * 100)}% saving kept by the customer, per month. It is the ceiling a
                  robot can charge, not a price.
                </li>
                <li>
                  <span className="text-ink">Repeatability:</span> O*NET ratings for the closest occupation: importance of
                  repeating the same tasks, time spent on repetitive motions and pace set by equipment, against freedom to
                  set one&rsquo;s own tasks.
                </li>
                <li>
                  <span className="text-ink">Robot suitability score:</span> {Math.round(fitModel.fitWeights.economics * 100)}%
                  economics (max robot price on a log scale, {fmtPrice(fitModel.priceFloor)} = 0 to{" "}
                  {fmtPrice(fitModel.priceCap)} = 100) and {Math.round(fitModel.fitWeights.repeatability * 100)}%
                  repeatability.
                </li>
              </ol>
              <p className="mt-4 text-xs text-mute">Sources: {fitModel.sources.join("; ")}.</p>
            </div>
            <div className="rounded-lg border border-line p-6">
              <h3 className="font-display text-lg font-semibold">How we checked it</h3>
              <ul className="mt-4 space-y-3 text-sm text-mute">
                {methodology.validation.slice(0, 2).map((v) => (
                  <li key={v} className="flex gap-3">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-mint" aria-hidden />
                    <span>{v}</span>
                  </li>
                ))}
              </ul>
            </div>
            <details className="group rounded-lg border border-line p-6">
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
