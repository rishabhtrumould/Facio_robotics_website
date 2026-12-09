"use client";

import { useMemo, useState } from "react";
import { type App, type SiteType, SITE, fmtMoney, fmtPrice, marketplace, sum } from "@/lib/marketplace";

const APPS = marketplace.apps;
const BUNDLES = marketplace.bundles;

/** Validated categorical slots (dark surface): aqua, blue, amber. */
export const SITE_COLOR: Record<SiteType, string> = {
  fixed: "#00a888",
  semi: "#338ced",
  moving: "#d28e05",
};
const SITE_ORDER: SiteType[] = ["fixed", "semi", "moving"];

// chart geometry
const W = 760;
const H = 440;
const PAD = { l: 56, r: 16, t: 16, b: 44 };
const X0 = 25;
const X1 = 80;
const Y0 = Math.log(30);
const Y1 = Math.log(25000);
const sx = (v: number) => PAD.l + ((Math.min(Math.max(v, X0), X1) - X0) / (X1 - X0)) * (W - PAD.l - PAD.r);
const sy = (v: number) => H - PAD.b - ((Math.log(Math.max(v, 30)) - Y0) / (Y1 - Y0)) * (H - PAD.t - PAD.b);
const Y_TICKS = [100, 300, 1000, 3000, 10000];
const X_TICKS = [30, 40, 50, 60, 70, 80];

function Scatter({ price, onPick }: { price: number; onPick: (a: App) => void }) {
  const [hover, setHover] = useState<App | null>(null);
  const maxM = Math.max(...APPS.map((a) => a.marketM));
  const r = (a: App) => 3 + Math.sqrt(a.marketM / maxM) * 13;
  const dots = useMemo(() => [...APPS].sort((a, b) => b.marketM - a.marketM), []);
  const py = sy(price);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Scatter of all applications: repeatability against maximum robot price">
        {/* grid */}
        {Y_TICKS.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={sy(t)} y2={sy(t)} stroke="#2e2e2e" />
            <text x={PAD.l - 8} y={sy(t) + 4} textAnchor="end" fontSize="11" fill="#8f8f8f">
              {fmtPrice(t)}
            </text>
          </g>
        ))}
        {X_TICKS.map((t) => (
          <text key={t} x={sx(t)} y={H - PAD.b + 18} textAnchor="middle" fontSize="11" fill="#8f8f8f">
            {t}
          </text>
        ))}
        <text x={(W + PAD.l) / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="#8f8f8f">
          Repeatability (O*NET, 0–100) →
        </text>
        <text transform={`translate(12 ${(H - PAD.b + PAD.t) / 2}) rotate(-90)`} textAnchor="middle" fontSize="11" fill="#8f8f8f">
          Max robot price a month →
        </text>

        {/* price line */}
        <rect x={PAD.l} y={PAD.t} width={W - PAD.l - PAD.r} height={Math.max(py - PAD.t, 0)} fill="#3ecf8e" opacity="0.05" />
        <line x1={PAD.l} x2={W - PAD.r} y1={py} y2={py} stroke="#3ecf8e" strokeDasharray="4 4" strokeWidth="1.5" />

        {/* dots */}
        {dots.map((a) => {
          const above = a.maxRobotPrice >= price;
          return (
            <circle
              key={a.id}
              cx={sx(a.repeatability)}
              cy={sy(a.maxRobotPrice)}
              r={r(a)}
              fill={SITE_COLOR[a.siteType]}
              fillOpacity={above ? 0.75 : 0.22}
              stroke="#121212"
              strokeWidth="2"
              className="cursor-pointer"
              onMouseEnter={() => setHover(a)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onPick(a)}
            >
              <title>{a.name}</title>
            </circle>
          );
        })}
        <text x={PAD.l + 6} y={py - 7} fontSize="11" fontWeight="500" fill="#3ecf8e" stroke="#121212" strokeWidth="4" paintOrder="stroke" pointerEvents="none">
          Robot at {fmtPrice(price)}/mo pays off above this line
        </text>
        {hover && (
          <circle cx={sx(hover.repeatability)} cy={sy(hover.maxRobotPrice)} r={r(hover) + 3} fill="none" stroke="#ededed" strokeWidth="1.5" pointerEvents="none" />
        )}
      </svg>
      {hover && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-10 w-64 rounded-md border border-line bg-canvas p-3 text-xs shadow-xl"
          style={{
            left: `min(calc(${(sx(hover.repeatability) / W) * 100}% + 12px), calc(100% - 16rem))`,
            top: `${(sy(hover.maxRobotPrice) / H) * 100}%`,
          }}
        >
          <div className="font-semibold text-ink">{hover.name}</div>
          <div className="mb-2 text-mute">{hover.industry}</div>
          <Row k="Robot fit score" v={String(hover.fit)} />
          <Row k="Max robot price" v={`${fmtPrice(hover.maxRobotPrice)}/mo`} />
          <Row k="Repeatability" v={String(hover.repeatability)} />
          <Row k="Loaded labor cost" v={`$${hover.loadedHourly.toFixed(0)}/hr`} />
          <Row k="Site" v={SITE[hover.siteType].label} />
          <Row k="Labor spend" v={fmtMoney(hover.marketM)} />
        </div>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 py-0.5">
      <span className="text-mute">{k}</span>
      <span className="tabular text-ink">{v}</span>
    </div>
  );
}

function Bundles({ price }: { price: number }) {
  const [all, setAll] = useState(false);
  const list = all ? BUNDLES : BUNDLES.slice(0, 12);
  const max = BUNDLES[0].maxRobotPrice;
  return (
    <div>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead className="bg-paper text-left text-xs font-semibold uppercase tracking-wide text-mute">
            <tr>
              <th className="px-4 py-3">Industry</th>
              <th className="px-4 py-3">Site</th>
              <th className="px-4 py-3 text-right">Tasks</th>
              <th className="px-4 py-3 text-right">Robot work per site</th>
              <th className="px-4 py-3">Max robot price a month, all tasks</th>
            </tr>
          </thead>
          <tbody>
            {list.map((b) => {
              const clears = b.maxRobotPrice >= price;
              const lift = b.maxRobotPrice - b.bestSinglePrice;
              return (
                <tr key={b.industry} className="border-t border-line align-middle">
                  <td className="px-4 py-3">
                    <span className="font-medium">{b.industry}</span>
                    <span className="block text-xs text-mute">{b.hoursLabel}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs">
                      <span className="size-2 rounded-full" style={{ background: SITE_COLOR[b.siteType] }} aria-hidden />
                      {SITE[b.siteType].label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular">{b.tasks}</td>
                  <td className="px-4 py-3 text-right tabular">
                    {b.robotsPerSite >= 1 ? `${b.robotsPerSite.toFixed(b.robotsPerSite < 10 ? 1 : 0)} robots` : `${Math.round(b.utilization * 100)}% of one`}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-2 flex-1 rounded-r bg-line/60">
                        <div
                          className="h-2 rounded-r"
                          style={{ width: `${(b.maxRobotPrice / max) * 100}%`, background: clears ? "#3ecf8e" : "#4a4a4a" }}
                        />
                      </div>
                      <span className="w-16 text-right font-semibold tabular">{fmtPrice(b.maxRobotPrice)}</span>
                    </div>
                    {lift > 50 && (
                      <span className="mt-1 block text-xs text-mint">+{fmtPrice(lift)} vs best single task</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex justify-center">
        <button
          type="button"
          onClick={() => setAll((x) => !x)}
          className="rounded-md border border-line px-4 py-2 text-sm font-medium transition hover:border-mint hover:text-mint"
        >
          {all ? "Show top 12" : `Show all ${BUNDLES.length} industries`}
        </button>
      </div>
    </div>
  );
}

export default function FitSection({ onPick }: { onPick: (a: App) => void }) {
  const [price, setPrice] = useState(5000);
  const clearing = APPS.filter((a) => a.maxRobotPrice >= price);
  const bundlesClearing = BUNDLES.filter((b) => b.maxRobotPrice >= price).length;
  const top = [...APPS].sort((a, b) => b.fit - a.fit).slice(0, 8);

  return (
    <section id="robot-fit" className="border-y border-line bg-paper/40">
      <div className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 sm:px-8 sm:py-28">
        <div className="max-w-3xl">
          <p className="font-mono text-xs uppercase tracking-[0.12em] text-mint">Robot fit</p>
          <h2 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight sm:text-5xl">
            Can a robot pay for itself here?
          </h2>
          <p className="mt-4 text-lg text-mute">
            A job is a good fit when it pays enough, repeats enough and stays in one place long enough to keep a robot
            busy. For each application we work out the most a robot could charge a month and still save the customer{" "}
            {Math.round(marketplace.fitModel.customerSavings * 100)}%, and how repeatable the work is from O*NET job
            ratings.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="self-start rounded-lg border border-line bg-canvas p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center gap-4 text-xs text-mute">
              {SITE_ORDER.map((s) => (
                <span key={s} className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full" style={{ background: SITE_COLOR[s] }} aria-hidden />
                  {SITE[s].label}
                </span>
              ))}
              <span className="ml-auto">Dot size = labor spend · click a dot to open it</span>
            </div>
            <Scatter price={price} onPick={onPick} />
          </div>

          <div className="flex flex-col gap-6">
            <div className="rounded-lg border border-line bg-canvas p-6">
              <label htmlFor="price" className="text-sm font-medium">
                If a robot costs <span className="font-semibold text-mint">{fmtPrice(price)}</span> a month, all in
              </label>
              <input
                id="price"
                type="range"
                min={1000}
                max={15000}
                step={500}
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="mt-4 w-full accent-[#3ecf8e]"
              />
              <div className="flex justify-between text-xs text-mute">
                <span>$1K</span>
                <span>$15K</span>
              </div>
              <dl className="mt-6 grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs text-mute">Applications that pay</dt>
                  <dd className="mt-1 font-display text-3xl font-medium tabular">
                    {clearing.length}
                    <span className="text-base text-mute"> / {APPS.length}</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-mute">Labor spend they cover</dt>
                  <dd className="mt-1 font-display text-3xl font-medium tabular">{fmtMoney(sum(clearing, (a) => a.marketM))}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs text-mute">Industries that pay when one robot shares every task at a site</dt>
                  <dd className="mt-1 font-display text-3xl font-medium tabular">
                    {bundlesClearing}
                    <span className="text-base text-mute"> / {BUNDLES.length}</span>
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-lg border border-line bg-canvas p-6">
              <h3 className="text-sm font-medium">Highest robot fit</h3>
              <ol className="mt-3 space-y-2.5">
                {top.map((a) => (
                  <li key={a.id}>
                    <button type="button" onClick={() => onPick(a)} className="flex w-full items-center gap-3 text-left text-sm hover:text-mint">
                      <span className="w-8 shrink-0 rounded bg-mint/15 py-0.5 text-center text-xs font-semibold text-mint tabular">{a.fit}</span>
                      <span className="min-w-0 flex-1 truncate">{a.name}</span>
                      <span className="shrink-0 text-xs text-mute tabular">{fmtPrice(a.maxRobotPrice)}/mo</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>

        <div className="mt-20 max-w-3xl">
          <h3 className="font-display text-2xl font-medium tracking-tight sm:text-3xl">One robot, many tasks, one site.</h3>
          <p className="mt-3 text-mute">
            Where one worker covers several jobs, no single task keeps a robot busy. A robot that learns every task at the
            same site changes that. Here each industry&rsquo;s robot-doable tasks are added up at one typical site, with the
            robot taking the highest-value work first.
          </p>
        </div>
        <div className="mt-8">
          <Bundles price={price} />
        </div>
      </div>
    </section>
  );
}
