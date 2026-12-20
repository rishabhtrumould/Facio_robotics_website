"use client";

import { Fragment, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import RobotScatter from "./RobotScatter";
import {
  type App,
  type Danger,
  type Doable,
  type SiteType,
  DANGER,
  DANGER_COLOR,
  DOABLE,
  SECTORS,
  SITE,
  SITE_COLOR,
  fmtMoney,
  fmtPrice,
  fmtWorkers,
  marketplace,
  sum,
} from "@/lib/marketplace";
import { type SearchResult, EXAMPLES, search } from "@/lib/search";

const APPS = marketplace.apps;
const INDUSTRY = new Map(marketplace.industries.map((i) => [i.name, i]));
const BUNDLE = new Map(marketplace.bundles.map((b) => [b.industry, b]));
const FIT = marketplace.fitModel;
const DANGERS: Danger[] = ["H", "M", "L"];
const DOABLES: Doable[] = ["Y", "P", "N"];
const SITES: SiteType[] = ["fixed", "semi", "moving"];

type SortKey = "marketM" | "workersK" | "wageK" | "fit" | "maxRobotPrice" | "automatedShare" | "name";

interface Filters {
  q: string;
  sector: string;
  danger: Danger[];
  doable: Doable[];
  openOnly: boolean;
  site: SiteType[];
  /** lowest robot suitability score to show */
  minFit: number;
  /** robot price a month; show only jobs whose max robot pay clears it (0 = any) */
  robotPrice: number;
}

const EMPTY: Filters = { q: "", sector: "all", danger: [], doable: [], openOnly: false, site: [], minFit: 0, robotPrice: 0 };
const PRICE_MAX = 15000;
const PRICE_STEP = 500;

/* ---------- small pieces ---------- */

function DangerPill({ d }: { d: Danger }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm">
      <span className="size-2.5 rounded-full" style={{ background: DANGER_COLOR[d] }} aria-hidden />
      {DANGER[d].short}
    </span>
  );
}

function DoablePill({ f }: { f: Doable }) {
  const cls =
    f === "Y" ? "bg-mint text-black" : f === "P" ? "bg-mint/15 text-mint" : "bg-line text-mute";
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {DOABLE[f].short}
    </span>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3.5 text-sm font-medium transition-colors ${
        active ? "border-mint bg-mint/10 text-mint" : "border-line bg-canvas text-ink hover:border-ink/40"
      }`}
    >
      {children}
    </button>
  );
}

function FitBadge({ v }: { v: number }) {
  const cls = v >= 70 ? "bg-mint text-black" : v >= 50 ? "bg-mint/20 text-mint" : "bg-line text-mute";
  return <span className={`inline-block w-9 rounded py-0.5 text-center text-xs font-semibold tabular ${cls}`}>{v}</span>;
}

/* ---------- spotlight: high danger + doable today ---------- */

function Spotlight({ onSeeAll }: { onSeeAll: () => void }) {
  const list = APPS.filter((a) => a.danger === "H" && a.doable === "Y").sort((a, b) => b.marketM - a.marketM);
  const top = list.slice(0, 9);
  return (
    <section className="border-y border-line bg-paper">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="font-mono text-xs uppercase tracking-[0.12em] text-mint">Dangerous jobs</p>
            <h2 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight sm:text-5xl">
              {list.length} jobs that can kill or maim, and a robot could do today.
            </h2>
            <p className="mt-4 text-lg text-ink/65">
              {fmtMoney(sum(list, (a) => a.marketM))} a year of US labor in work that is high-danger and repeatable
              enough for a robot now. Ranked by labor spend.
            </p>
          </div>
          <button
            type="button"
            onClick={onSeeAll}
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-md bg-mint px-4 py-2 font-medium text-black transition hover:bg-mint/85 lg:self-auto"
          >
            See all {list.length} <span aria-hidden>↓</span>
          </button>
        </div>
        <ol className="mt-12 grid gap-px overflow-hidden rounded-lg bg-line sm:grid-cols-2 lg:grid-cols-3">
          {top.map((a, i) => (
            <li key={a.id} className="flex flex-col gap-3 bg-paper p-6 transition-colors hover:bg-[#232323]">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-sm text-ink/45 tabular">{String(i + 1).padStart(2, "0")}</span>
                <span className="font-display text-2xl font-medium tabular">{fmtMoney(a.marketM)}</span>
              </div>
              <div>
                <h3 className="text-lg font-semibold leading-snug">{a.name}</h3>
                <p className="text-sm text-ink/50">{a.industry}</p>
              </div>
              <p className="text-sm text-ink/75">
                <span className="font-medium text-[#F59A6A]">Risk: </span>
                {a.dangerWhy}
              </p>
              <p className="mt-auto text-sm text-ink/50">
                {fmtWorkers(a.workersK)} US workers · {a.open ? "No mobile robot doing it today" : a.whoToday}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------- opportunity matrix: danger x doability ---------- */

function mix(t: number) {
  // sequential teal ramp, near-surface -> #0F766E
  const a = [36, 36, 36];
  const b = [62, 207, 142];
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${c.join(",")})`;
}

function Matrix({ onPick, f }: { onPick: (d: Danger, x: Doable) => void; f: Filters }) {
  const cells = DANGERS.map((d) =>
    DOABLES.map((x) => {
      const list = APPS.filter((a) => a.danger === d && a.doable === x);
      return { d, x, n: list.length, m: sum(list, (a) => a.marketM) };
    }),
  );
  const max = Math.max(...cells.flat().map((c) => c.m));
  return (
    <div>
      <div className="grid grid-cols-[auto_repeat(3,minmax(0,1fr))] gap-0.5 text-sm">
        <div />
        {DOABLES.map((x) => (
          <div key={x} className="px-2 pb-2 text-center text-xs font-semibold uppercase tracking-wide text-mute">
            {DOABLE[x].short}
          </div>
        ))}
        {cells.map((row) => (
          <Fragment key={row[0].d}>
            <div className="flex items-center gap-1.5 pr-3 text-xs font-semibold uppercase tracking-wide text-mute">
              <span className="size-2.5 rounded-full" style={{ background: DANGER_COLOR[row[0].d] }} aria-hidden />
              {DANGER[row[0].d].short}
            </div>
            {row.map((c) => {
              const t = Math.sqrt(c.m / max);
              const dark = t > 0.55;
              const active = f.danger.length === 1 && f.danger[0] === c.d && f.doable.length === 1 && f.doable[0] === c.x;
              return (
                <button
                  key={c.x}
                  type="button"
                  onClick={() => onPick(c.d, c.x)}
                  aria-label={`${DANGER[c.d].label}, ${DOABLE[c.x].label}: ${c.n} applications, ${fmtMoney(c.m)} a year. Show in table.`}
                  className={`group flex aspect-[4/3] flex-col items-start justify-between rounded-md p-3 text-left transition sm:p-4 ${
                    active ? "ring-2 ring-ink ring-offset-2 ring-offset-canvas" : "hover:ring-2 hover:ring-ink/30"
                  }`}
                  style={{ background: mix(t), color: dark ? "#0b0b0b" : "#ededed" }}
                >
                  <span className="font-display text-xl font-medium tabular sm:text-3xl">{fmtMoney(c.m)}</span>
                  <span className={`text-xs sm:text-sm ${dark ? "text-ink/85" : "text-ink/75"}`}>
                    {c.n} application{c.n === 1 ? "" : "s"}
                  </span>
                </button>
              );
            })}
          </Fragment>
        ))}
      </div>
      <div className="mt-3 flex justify-between pl-16 text-xs text-mute">
        <span>Robot-doable today? →</span>
        <span>Click a cell to filter the table</span>
      </div>
    </div>
  );
}

/* ---------- sector bars stacked by danger ---------- */

function SectorChart({ onPick, f }: { onPick: (s: string) => void; f: Filters }) {
  const [hover, setHover] = useState<string | null>(null);
  const rows = SECTORS.map((s) => {
    const list = APPS.filter((a) => a.sector === s);
    const by = Object.fromEntries(DANGERS.map((d) => [d, sum(list.filter((a) => a.danger === d), (a) => a.marketM)])) as Record<
      Danger,
      number
    >;
    return { s, total: sum(list, (a) => a.marketM), by, n: list.length };
  }).sort((a, b) => b.total - a.total);
  const max = rows[0].total;
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-4 text-xs text-mute" aria-hidden>
        {DANGERS.map((d) => (
          <span key={d} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: DANGER_COLOR[d] }} />
            {DANGER[d].short} danger
          </span>
        ))}
      </div>
      <ul className="flex flex-col gap-3">
        {rows.map((r) => {
          const active = f.sector === r.s;
          const segs = DANGERS.filter((d) => r.by[d] > 0);
          return (
            <li key={r.s} className="relative">
              <button
                type="button"
                onClick={() => onPick(r.s)}
                onMouseEnter={() => setHover(r.s)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(r.s)}
                onBlur={() => setHover(null)}
                aria-pressed={active}
                aria-label={`${r.s}: ${fmtMoney(r.total)} total; high danger ${fmtMoney(r.by.H)}, medium ${fmtMoney(
                  r.by.M,
                )}, low ${fmtMoney(r.by.L)}. Filter table.`}
                className={`grid w-full grid-cols-[minmax(0,11rem)_minmax(0,1fr)_3.5rem] items-center gap-3 rounded-md py-1 text-left text-sm transition sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_4rem] ${
                  active ? "font-semibold" : ""
                } ${hover && hover !== r.s ? "opacity-60" : ""}`}
              >
                <span className="truncate">{r.s}</span>
                <span className="flex h-5 gap-0.5" style={{ width: `${(r.total / max) * 100}%` }}>
                  {segs.map((d, i) => (
                    <span
                      key={d}
                      className={i === segs.length - 1 ? "rounded-r" : ""}
                      style={{ width: `${(r.by[d] / r.total) * 100}%`, background: DANGER_COLOR[d] }}
                    />
                  ))}
                </span>
                <span className="text-right font-medium tabular">{fmtMoney(r.total)}</span>
              </button>
              {hover === r.s && (
                <div
                  role="tooltip"
                  className="pointer-events-none absolute left-[11rem] top-full z-10 mt-1 w-56 rounded-lg border border-line bg-canvas p-3 text-xs shadow-lg sm:left-[15rem]"
                >
                  <div className="mb-1.5 font-semibold">{r.s}</div>
                  {DANGERS.map((d) => (
                    <div key={d} className="flex items-center justify-between gap-3 py-0.5">
                      <span className="inline-flex items-center gap-1.5 text-mute">
                        <span className="size-2 rounded-sm" style={{ background: DANGER_COLOR[d] }} />
                        {DANGER[d].short}
                      </span>
                      <span className="tabular">{fmtMoney(r.by[d])}</span>
                    </div>
                  ))}
                  <div className="mt-1.5 border-t border-line pt-1.5 text-mute">{r.n} applications</div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------- robot suitability (row detail) ---------- */

const PRICE_POINTS = [4000, 6000, 8000];

function econPart(price: number) {
  const lo = Math.log(FIT.priceFloor);
  const hi = Math.log(FIT.priceCap);
  return Math.max(0, Math.min(1, (Math.log(Math.max(price, 1)) - lo) / (hi - lo)));
}

function verdict(fit: number) {
  if (fit >= 70) return { t: "Strong fit", c: "text-mint" };
  if (fit >= 50) return { t: "Workable fit", c: "text-ink" };
  if (fit >= 35) return { t: "Weak fit", c: "text-mute" };
  return { t: "Poor fit", c: "text-mute" };
}

function Meter({ v, color = "#3ecf8e" }: { v: number; color?: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
      <div className="h-full rounded-full" style={{ width: `${Math.max(2, Math.min(100, v))}%`, background: color }} />
    </div>
  );
}

function Stat({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div className="border-b border-line/60 pb-2">
      <dt className="text-xs text-mute">{k}</dt>
      <dd className="mt-0.5 tabular text-ink">{v}</dd>
      {sub && <dd className="text-xs text-mute">{sub}</dd>}
    </div>
  );
}

function Suitability({ a }: { a: App }) {
  const econ = Math.round(econPart(a.maxRobotPrice) * 100);
  const v = verdict(a.fit);
  const b = BUNDLE.get(a.industry);
  const ew = FIT.fitWeights.economics;
  const rw = FIT.fitWeights.repeatability;
  const robots = a.robotsPerSite;
  const fte = a.ftePerSite < 1 ? a.ftePerSite.toFixed(2) : a.ftePerSite.toFixed(1);
  const hrs = Math.round(a.utilization * 100);

  return (
    <div className="mb-6 rounded-md border border-line bg-canvas p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-mute">Robot suitability</h4>
        <span className="text-xs text-mute">How likely one robot pays for itself on this job</span>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
        {/* score */}
        <div>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-4xl font-medium tabular">{a.fit}</span>
            <span className="text-mute">/ 100</span>
            <span className={`ml-2 text-sm font-semibold ${v.c}`}>{v.t}</span>
          </div>
          <div className="mt-4 space-y-3 text-sm">
            <div>
              <div className="mb-1 flex justify-between">
                <span className="text-mute">Economics ({Math.round(ew * 100)}%)</span>
                <span className="tabular">{econ}</span>
              </div>
              <Meter v={econ} />
            </div>
            <div>
              <div className="mb-1 flex justify-between">
                <span className="text-mute">Repeatability ({Math.round(rw * 100)}%)</span>
                <span className="tabular">{a.repeatability}</span>
              </div>
              <Meter v={a.repeatability} color="#338ced" />
            </div>
          </div>
          <p className="mt-3 text-xs text-mute">
            Economics scores the max robot pay on a log scale, {fmtPrice(FIT.priceFloor)} = 0 to{" "}
            {fmtPrice(FIT.priceCap)} = 100.
          </p>
        </div>

        {/* pay */}
        <div>
          <div className="text-xs text-mute">Max a robot could charge</div>
          <div className="mt-1 font-display text-4xl font-medium tabular">
            {fmtPrice(a.maxRobotPrice)}
            <span className="text-base text-mute"> /month</span>
          </div>
          <p className="mt-1 text-xs text-mute">
            All in, while the customer still keeps {Math.round(FIT.customerSavings * 100)}% of the labor it replaces.
          </p>
          <ul className="mt-4 space-y-1.5 text-sm">
            {PRICE_POINTS.map((p) => {
              const ok = a.maxRobotPrice >= p;
              return (
                <li key={p} className="flex items-center justify-between">
                  <span className="text-mute">Robot at {fmtPrice(p)}/mo</span>
                  <span className={ok ? "font-semibold text-mint" : "text-mute"}>{ok ? "Pays off" : "Does not pay"}</span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* utilization */}
        <div>
          <div className="text-xs text-mute">How busy one robot stays</div>
          <div className="mt-1 font-display text-4xl font-medium tabular">
            {hrs}
            <span className="text-base text-mute">%</span>
          </div>
          <div className="mt-2">
            <Meter v={hrs} color="#d28e05" />
          </div>
          <p className="mt-2 text-xs text-mute">
            {robots >= 1
              ? `Enough of this work at a typical site for ${robots.toFixed(robots < 10 ? 1 : 0)} robots.`
              : `This task alone fills ${hrs}% of one robot's hours at a typical site.`}{" "}
            {SITE[a.siteType].label}: {SITE[a.siteType].desc.toLowerCase()}.
          </p>
        </div>
      </div>

      <dl className="mt-6 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <Stat k="Loaded labor cost" v={`$${a.loadedHourly.toFixed(2)}/hr`} sub={`$${a.wageK}K wage × ${a.lf} for benefits and overhead`} />
        <Stat k="Labor one robot covers" v={`${fmtMoney(a.laborPerRobot / 1e6)} a year`} />
        <Stat k="Work hours" v={a.siteHoursLabel} sub={`${SITE[a.siteType].label}, ${Math.round(FIT.siteFactor[a.siteType] * 100)}% of robot hours usable`} />
        <Stat k="Work per site" v={`${fte} workers on this task`} />
        <Stat k="Sites in the US" v={`${a.sites.toLocaleString("en-US")}${a.sitesSourced ? "" : " (estimate)"}`} />
        <Stat k="Share a robot can take" v={`${Math.round(FIT.coverage[a.doable] * 100)}% of the task`} sub={DOABLE[a.doable].label} />
        <Stat k="Closest occupation" v={a.socTitle} sub={`O*NET ${a.soc}`} />
        <Stat k="Repeatability" v={`${a.repeatability} / 100`} />
      </dl>

      {b && b.tasks > 1 && (
        <div className="mt-5 rounded-md border border-line/80 bg-paper p-3 text-sm">
          <span className="font-semibold">One robot, every task at the site.</span>{" "}
          <span className="text-mute">
            If one robot does all {b.tasks} robot-doable tasks in {a.industry.toLowerCase()} at the same site, it could
            charge up to <span className="font-semibold text-ink">{fmtPrice(b.maxRobotPrice)}/month</span>
            {b.maxRobotPrice > a.maxRobotPrice
              ? `, against ${fmtPrice(a.maxRobotPrice)} for this task alone.`
              : `, the same as this task alone: this task already keeps the robot busy.`}
          </span>
        </div>
      )}

      <p className="mt-4 text-xs text-mute">
        Repeatability from O*NET ratings for {a.socTitle}:{" "}
        {Object.entries(a.repeatParts)
          .map(([k, val]) => `${k.toLowerCase()} ${val.toFixed(1)}/5`)
          .join(" · ")}
        . Sites: {a.sitesSource}.
      </p>
    </div>
  );
}

/* ---------- explorer table ---------- */

function Detail({ a }: { a: App }) {
  const ind = INDUSTRY.get(a.industry);
  return (
    <div className="p-5 sm:p-6">
    <Suitability a={a} />
    <div className="grid gap-6 text-sm sm:grid-cols-2 lg:grid-cols-3">
      <div className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-mute">The work</h4>
        <p>{a.tasks}</p>
        <p className="text-mute">
          <span className="font-medium text-ink">Danger:</span> {a.dangerWhy}
        </p>
        <p className="text-mute">
          <span className="font-medium text-ink">Robot-doable:</span> {a.doableWhy}
        </p>
        {a.valueBeyondLabor && (
          <p className="text-mute">
            <span className="font-medium text-ink">Value beyond labor:</span> {a.valueBeyondLabor.replace(/^Value beyond labor:\s*/i, "")}
          </p>
        )}
      </div>
      <div className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-mute">Robots today</h4>
        <p>{a.whoToday}</p>
        <p className="text-mute">
          <span className="font-medium text-ink">Share automated:</span>{" "}
          {a.automatedShare > 0
            ? `${a.automatedShare < 0.001 ? "<0.1" : (a.automatedShare * 100).toFixed(a.automatedShare < 0.01 ? 1 : 0)}% (${fmtMoney(a.automatedM)} a year)`
            : "None measurable"}
        </p>
        {a.automatedBasis && <p className="text-mute">{a.automatedBasis}</p>}
        <p className="text-xs text-mute">
          <span className="font-medium text-ink">Sizing basis:</span> {a.basis}
          {a.sourced && <span className="ml-1.5 rounded bg-mint/10 px-1.5 py-0.5 font-medium text-mint">Sourced</span>}
        </p>
      </div>
      {ind && (
        <div className="space-y-3 sm:col-span-2 lg:col-span-1">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-mute">{ind.name}</h4>
          {ind.why && <p className="text-mute">Why automate: {ind.why}</p>}
          {ind.takeaways.length > 0 && (
            <ul className="list-disc space-y-1 pl-4">
              {ind.takeaways.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
          {ind.players.length > 0 && (
            <ul className="space-y-1.5">
              {ind.players.map((p) => (
                <li key={p.name} className="text-mute">
                  <span className="font-medium text-ink">{p.name}</span> · {p.what}
                  {p.scale && p.scale !== "n/d" ? ` · ${p.scale}` : ""}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
    </div>
  );
}

const COLS: { key: SortKey; label: string; className?: string }[] = [
  { key: "workersK", label: "US workers", className: "text-right" },
  { key: "wageK", label: "Avg wage", className: "text-right" },
  { key: "marketM", label: "Labor spend", className: "text-right" },
  { key: "fit", label: "Robot suitability", className: "text-right" },
  { key: "maxRobotPrice", label: "Max robot pay/mo", className: "text-right" },
];

function Table({
  f,
  setF,
  rows,
  open,
  setOpenId,
  chart,
  res,
}: {
  f: Filters;
  setF: (f: Filters) => void;
  /** what the search understood in the query */
  res: SearchResult;
  rows: App[];
  open: string | null;
  setOpenId: (id: string | null) => void;
  chart: ReactNode;
}) {
  // a column the reader clicked; it holds only until the search text changes
  const [manual, setManual] = useState<{ key: SortKey; dir: 1 | -1; q: string } | null>(null);
  const [limit, setLimit] = useState(40);

  // order: a clicked column, else what the query asked for ("biggest"), else best match, else labor spend
  const clicked = manual && manual.q === f.q ? manual : null;
  const byMatch = !clicked && !res.sort && res.scores !== null;
  const sort: { key: SortKey; dir: 1 | -1 } = clicked ?? res.sort ?? { key: "marketM", dir: -1 };

  const sorted = useMemo(() => {
    if (byMatch) return rows; // already ranked by the search
    const r = [...rows];
    r.sort((a, b) =>
      sort.key === "name" ? a.name.localeCompare(b.name) * sort.dir : ((a[sort.key] as number) - (b[sort.key] as number)) * sort.dir,
    );
    return r;
  }, [rows, byMatch, sort.key, sort.dir]);

  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const by = (key: SortKey) =>
    setManual({ key, dir: !byMatch && sort.key === key ? ((-sort.dir) as 1 | -1) : key === "name" ? 1 : -1, q: f.q });
  const arrow = (key: SortKey) => (!byMatch && sort.key === key ? (sort.dir === -1 ? " ↓" : " ↑") : "");
  /** take one understood phrase back out of the search text */
  const drop = (src: string) => {
    const i = f.q.toLowerCase().indexOf(src.toLowerCase());
    if (i < 0) return;
    setF({ ...f, q: (f.q.slice(0, i) + " " + f.q.slice(i + src.length)).replace(/\s+/g, " ").trim() });
  };
  const dirty = JSON.stringify(f) !== JSON.stringify(EMPTY);

  return (
    <div>
      {/* filters */}
      <div data-keep-pick className="flex flex-col gap-4 rounded-lg border border-line bg-paper p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Search applications</span>
            <input
              type="search"
              value={f.q}
              onChange={(e) => setF({ ...f, q: e.target.value })}
              placeholder="Ask anything, e.g. 10 best jobs for robots today"
              className="h-11 w-full rounded-md border border-line bg-canvas px-5 text-sm outline-none placeholder:text-mute/70 focus:border-ink"
            />
          </label>
          <label className="sm:w-72">
            <span className="sr-only">Sector</span>
            <select
              value={f.sector}
              onChange={(e) => setF({ ...f, sector: e.target.value })}
              className="h-11 w-full rounded-md border border-line bg-canvas px-4 text-sm outline-none focus:border-ink"
            >
              <option value="all">All sectors</option>
              {SECTORS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        {/* what the search understood, or things to try */}
        {f.q.trim() === "" ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-mute">Try</span>
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setF({ ...f, q: ex })}
                className="rounded-full border border-line px-3 py-1 text-mute transition-colors hover:border-mint hover:text-mint"
              >
                {ex}
              </button>
            ))}
          </div>
        ) : (
          (res.understood.length > 0 || res.corrected.length > 0 || res.loose) && (
            <div className="flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
              {res.understood.length > 0 && (
                <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-mute">Understood as</span>
              )}
              {res.understood.map((u) => (
                <button
                  key={u.label + u.src}
                  type="button"
                  onClick={() => drop(u.src)}
                  aria-label={`${u.label}. Remove from search.`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-mint bg-mint/10 px-3 py-1 font-medium text-mint transition-colors hover:bg-mint/20"
                >
                  {u.label}
                  <span aria-hidden>×</span>
                </button>
              ))}
              {res.corrected.map((c) => (
                <span key={c.from} className="text-mute">
                  Showing <span className="font-medium text-ink">{c.to}</span> for &ldquo;{c.from}&rdquo;.
                </span>
              ))}
              {res.loose && <span className="text-mute">No job has every word, so these are the closest.</span>}
            </div>
          )
        )}
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-mute">Danger</span>
          {DANGERS.map((d) => (
            <Chip key={d} active={f.danger.includes(d)} onClick={() => setF({ ...f, danger: toggle(f.danger, d) })}>
              <span className="size-2 rounded-full" style={{ background: DANGER_COLOR[d] }} aria-hidden />
              {DANGER[d].short}
            </Chip>
          ))}
          <span className="ml-3 mr-1 text-xs font-semibold uppercase tracking-wide text-mute">Robot-doable</span>
          {DOABLES.map((x) => (
            <Chip key={x} active={f.doable.includes(x)} onClick={() => setF({ ...f, doable: toggle(f.doable, x) })}>
              {DOABLE[x].short}
            </Chip>
          ))}
          <span className="ml-3 mr-1 text-xs font-semibold uppercase tracking-wide text-mute">Site</span>
          {SITES.map((x) => (
            <Chip key={x} active={f.site.includes(x)} onClick={() => setF({ ...f, site: toggle(f.site, x) })}>
              <span className="size-2 rounded-full" style={{ background: SITE_COLOR[x] }} aria-hidden />
              {SITE[x].label.replace(" site", "")}
            </Chip>
          ))}
          <span className="ml-3" />
          <Chip active={f.openOnly} onClick={() => setF({ ...f, openOnly: !f.openOnly })}>
            No mobile robot yet
          </Chip>
          {dirty && (
            <button type="button" onClick={() => setF(EMPTY)} className="ml-auto text-sm font-medium text-mute underline-offset-4 hover:text-ink hover:underline">
              Clear filters
            </button>
          )}
        </div>
        <div className="grid gap-5 border-t border-line pt-4 sm:grid-cols-2 sm:gap-8">
          <label className="block">
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-xs font-semibold uppercase tracking-wide text-mute">Robot suitability</span>
              <span className="tabular">
                {f.minFit > 0 ? (
                  <>
                    at least <span className="font-semibold text-mint">{f.minFit}</span> / 100
                  </>
                ) : (
                  <span className="text-mute">Any score</span>
                )}
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={90}
              step={5}
              value={f.minFit}
              onChange={(e) => setF({ ...f, minFit: Number(e.target.value) })}
              className="mt-3 w-full accent-mint"
              aria-label="Lowest robot suitability score"
            />
            <span className="mt-1 flex justify-between text-xs text-mute">
              <span>0</span>
              <span>90</span>
            </span>
          </label>
          <label className="block">
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-xs font-semibold uppercase tracking-wide text-mute">Robot price a month</span>
              <span className="tabular">
                {f.robotPrice > 0 ? (
                  <>
                    jobs that pay a <span className="font-semibold text-mint">{fmtPrice(f.robotPrice)}</span> robot
                  </>
                ) : (
                  <span className="text-mute">Any price</span>
                )}
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={PRICE_MAX}
              step={PRICE_STEP}
              value={f.robotPrice}
              onChange={(e) => setF({ ...f, robotPrice: Number(e.target.value) })}
              className="mt-3 w-full accent-mint"
              aria-label="Robot price a month, all in"
            />
            <span className="mt-1 flex justify-between text-xs text-mute">
              <span>Any</span>
              <span>{fmtPrice(PRICE_MAX)}</span>
            </span>
          </label>
        </div>
      </div>

      <div className="mt-6">{chart}</div>

      {/* summary of current view */}
      <p className="mt-5 text-sm text-mute" aria-live="polite">
        <span className="font-semibold text-ink">{rows.length}</span> applications ·{" "}
        <span className="font-semibold text-ink">{fmtMoney(sum(rows, (a) => a.marketM))}</span> labor spend ·{" "}
        <span className="font-semibold text-ink">{fmtWorkers(sum(rows, (a) => a.workersK))}</span> US workers
        {byMatch && rows.length > 1 && <> · best match first</>}
      </p>

      {/* table */}
      <div data-keep-pick className="mt-3 overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[980px] border-collapse text-sm">
          <thead className="bg-paper text-left text-xs font-semibold uppercase tracking-wide text-mute">
            <tr>
              <th className="w-12 px-4 py-3 font-semibold">#</th>
              <th className="px-4 py-3">
                <button type="button" onClick={() => by("name")} className="uppercase hover:text-ink">
                  Application{arrow("name")}
                </button>
              </th>
              {COLS.map((c) => (
                <th key={c.key} className={`px-4 py-3 ${c.className}`}>
                  <button type="button" onClick={() => by(c.key)} className="uppercase hover:text-ink">
                    {c.label}
                    {arrow(c.key)}
                  </button>
                </th>
              ))}
              <th className="px-4 py-3">Danger</th>
              <th className="px-4 py-3">Doable</th>
              <th className="px-4 py-3">
                <button type="button" onClick={() => by("automatedShare")} className="uppercase hover:text-ink">
                  Robots today{arrow("automatedShare")}
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.slice(0, limit).map((a) => {
              const isOpen = open === a.id;
              return (
                <Fragment key={a.id}>
                  <tr
                    onClick={() => setOpenId(isOpen ? null : a.id)}
                    className={`cursor-pointer border-t border-line align-top transition-colors hover:bg-paper ${isOpen ? "bg-paper" : ""}`}
                  >
                    <td className="px-4 py-3.5 text-mute tabular">{a.rank}</td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenId(isOpen ? null : a.id);
                        }}
                        className="text-left"
                      >
                        <span className="font-semibold">{a.name}</span>
                        <span className="block text-xs text-mute">{a.industry}</span>
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular">{fmtWorkers(a.workersK)}</td>
                    <td className="px-4 py-3.5 text-right tabular">${a.wageK.toFixed(a.wageK < 100 ? 1 : 0).replace(/\.0$/, "")}K</td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular">{fmtMoney(a.marketM)}</td>
                    <td className="px-4 py-3.5 text-right">
                      <FitBadge v={a.fit} />
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular">{fmtPrice(a.maxRobotPrice)}</td>
                    <td className="px-4 py-3.5">
                      <DangerPill d={a.danger} />
                    </td>
                    <td className="px-4 py-3.5">
                      <DoablePill f={a.doable} />
                    </td>
                    <td className="max-w-[16rem] px-4 py-3.5 text-mute">
                      {a.open ? (
                        <span className="inline-block rounded-full bg-mint/15 px-2.5 py-0.5 text-xs font-semibold text-mint">Open</span>
                      ) : (
                        <span className="line-clamp-2 text-xs">{a.whoToday}</span>
                      )}
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className="bg-paper">
                      <td colSpan={10} className="border-t border-line/60">
                        <div className="sticky left-0 max-w-[calc(100vw-42px)] sm:max-w-[calc(100vw-66px)] xl:max-w-none">
                          <Detail a={a} />
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {sorted.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-16 text-center text-mute">
                  No applications match. Try fewer words, or clear the filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {sorted.length > limit && (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => setLimit((l) => l + 60)}
            className="rounded-md border border-line px-4 py-2 text-sm font-medium transition hover:border-mint hover:text-mint"
          >
            Show more ({sorted.length - limit} left)
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- composed ---------- */

export default function Explorer() {
  const [f, setF] = useState<Filters>(EMPTY);
  const [open, setOpenId] = useState<string | null>(null);
  // a dot picked on the scatter, and the filters to go back to when it is let go
  const [picked, setPicked] = useState<{ id: string; prev: Filters } | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  // any filter change by hand ends the pick (and keeps the new filters)
  const setFilters = (next: Filters) => {
    setPicked(null);
    setF(next);
  };

  const pick = (a: App) => {
    setPicked({ id: a.id, prev: picked ? picked.prev : f });
    setF({ ...EMPTY, q: a.name });
    setOpenId(a.id);
  };

  // let go of the pick on a click anywhere except a dot, the filters or the table, or on Escape
  useEffect(() => {
    if (!picked) return;
    const unpick = () => {
      setF(picked.prev);
      setOpenId(null);
      setPicked(null);
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (t?.closest("[data-dot], [data-keep-pick]")) return;
      unpick();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") unpick();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [picked]);

  const res = useMemo(() => search(f.q), [f.q]);

  const rows = useMemo(() => {
    const kept = res.rows.filter(
      (a) =>
        (f.sector === "all" || a.sector === f.sector) &&
        (!f.danger.length || f.danger.includes(a.danger)) &&
        (!f.doable.length || f.doable.includes(a.doable)) &&
        (!f.openOnly || a.open) &&
        (!f.site.length || f.site.includes(a.siteType)) &&
        a.fit >= f.minFit &&
        (!f.robotPrice || a.maxRobotPrice >= f.robotPrice),
    );
    // "top 10": order as asked, then keep that many
    if (!res.limit) return kept;
    const s = res.sort;
    return (s ? [...kept].sort((a, b) => (a[s.key] - b[s.key]) * s.dir) : kept).slice(0, res.limit);
  }, [f, res]);

  const shown = useMemo(() => new Set(rows.map((a) => a.id)), [rows]);

  const jump = (next: Filters) => {
    setFilters(next);
    requestAnimationFrame(() => tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <>
      <Spotlight onSeeAll={() => jump({ ...EMPTY, danger: ["H"], doable: ["Y"] })} />

      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="max-w-3xl">
          <p className="font-mono text-xs uppercase tracking-[0.12em] text-mint">The opportunity map</p>
          <h2 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight sm:text-5xl">
            Where the labor is, how dangerous it is, and what robots can do.
          </h2>
        </div>
        <div className="mt-14 grid gap-14 lg:grid-cols-2 lg:gap-16">
          <div>
            <h3 className="font-display text-xl font-semibold">Danger × robot-doability</h3>
            <p className="mb-6 mt-1 text-sm text-mute">US labor spend a year in each cell. Brighter means more spend.</p>
            <Matrix f={f} onPick={(d, x) => jump({ ...EMPTY, danger: [d], doable: [x] })} />
          </div>
          <div>
            <h3 className="font-display text-xl font-semibold">Labor spend by sector</h3>
            <p className="mb-6 mt-1 text-sm text-mute">Split by how dangerous the work is. Click a sector to filter.</p>
            <SectorChart f={f} onPick={(s) => jump({ ...EMPTY, sector: f.sector === s ? "all" : s })} />
          </div>
        </div>
      </section>

      <section id="explore" ref={tableRef} className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 sm:px-8 sm:py-24">
        <div className="mb-8 max-w-3xl">
          <p className="font-mono text-xs uppercase tracking-[0.12em] text-mint">All applications</p>
          <h2 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight sm:text-5xl">
            Explore every job we mapped.
          </h2>
          <p className="mt-4 text-lg text-mute">
            Search in plain words, filter and sort all {APPS.length} applications. Each row carries a robot suitability score and
            the most a robot could charge a month there; set a robot price to see which jobs pay it. Click a row for
            the full robot suitability breakdown, the tasks, the risks, who is automating it today and how we sized
            it.
          </p>
        </div>
        <Table
          f={f}
          setF={setFilters}
          rows={rows}
          res={res}
          open={open}
          setOpenId={setOpenId}
          chart={
            <RobotScatter
              shown={shown}
              price={f.robotPrice}
              selected={picked?.id ?? null}
              onPick={pick}
            />
          }
        />
      </section>
    </>
  );
}
