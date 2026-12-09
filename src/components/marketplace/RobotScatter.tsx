"use client";

import { useMemo, useState } from "react";
import { type App, type SiteType, SITE, SITE_COLOR, fmtMoney, fmtPrice, marketplace } from "@/lib/marketplace";

const APPS = marketplace.apps;
const SITE_ORDER: SiteType[] = ["fixed", "semi", "moving"];

// chart geometry
const W = 760;
const H = 400;
const PAD = { l: 56, r: 16, t: 16, b: 44 };
const X0 = 25;
const X1 = 80;
const Y0 = Math.log(30);
const Y1 = Math.log(25000);
const sx = (v: number) => PAD.l + ((Math.min(Math.max(v, X0), X1) - X0) / (X1 - X0)) * (W - PAD.l - PAD.r);
const sy = (v: number) => H - PAD.b - ((Math.log(Math.max(v, 30)) - Y0) / (Y1 - Y0)) * (H - PAD.t - PAD.b);
const Y_TICKS = [100, 300, 1000, 3000, 10000];
const X_TICKS = [30, 40, 50, 60, 70, 80];

/** Every application: repeatability against the most a robot could charge a month. */
export default function RobotScatter({
  shown,
  price,
  selected,
  onPick,
}: {
  shown: Set<string>;
  price: number;
  /** the dot picked on the chart, if any */
  selected: string | null;
  onPick: (a: App) => void;
}) {
  const [hover, setHover] = useState<App | null>(null);
  const maxM = useMemo(() => Math.max(...APPS.map((a) => a.marketM)), []);
  const r = (a: App) => 3 + Math.sqrt(a.marketM / maxM) * 13;
  // big dots first so small ones stay clickable; matching dots on top
  const dots = useMemo(
    () => [...APPS].sort((a, b) => Number(shown.has(a.id)) - Number(shown.has(b.id)) || b.marketM - a.marketM),
    [shown],
  );
  const py = price > 0 ? sy(price) : null;
  const sel = selected ? APPS.find((a) => a.id === selected) ?? null : null;

  return (
    <div className="rounded-lg border border-line bg-canvas p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-mute">
        <span className="font-semibold text-ink">Each dot is an application</span>
        {SITE_ORDER.map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: SITE_COLOR[s] }} aria-hidden />
            {SITE[s].label}
          </span>
        ))}
        {sel ? (
          <span className="inline-flex items-center gap-2 sm:ml-auto">
            <span className="text-ink">
              Selected: <span className="font-semibold">{sel.name}</span>
            </span>
            <button
              type="button"
              className="rounded border border-line px-2 py-0.5 font-medium text-ink hover:border-mint hover:text-mint"
            >
              Clear selection
            </button>
            <span className="hidden lg:inline">or click anywhere outside the dots · Esc</span>
          </span>
        ) : (
          <span className="sm:ml-auto">Dot size = labor spend · faded = outside your filters · click to open</span>
        )}
      </div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full"
          role="img"
          aria-label="Scatter of all applications: repeatability against the most a robot could charge a month"
        >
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
          <text
            transform={`translate(12 ${(H - PAD.b + PAD.t) / 2}) rotate(-90)`}
            textAnchor="middle"
            fontSize="11"
            fill="#8f8f8f"
          >
            Max robot pay a month →
          </text>

          {py !== null && (
            <>
              <rect x={PAD.l} y={PAD.t} width={W - PAD.l - PAD.r} height={Math.max(py - PAD.t, 0)} fill="#3ecf8e" opacity="0.05" />
              <line x1={PAD.l} x2={W - PAD.r} y1={py} y2={py} stroke="#3ecf8e" strokeDasharray="4 4" strokeWidth="1.5" />
            </>
          )}

          {dots.map((a) => {
            const on = shown.has(a.id);
            return (
              <circle
                key={a.id}
                cx={sx(a.repeatability)}
                cy={sy(a.maxRobotPrice)}
                r={r(a)}
                fill={SITE_COLOR[a.siteType]}
                fillOpacity={on ? 0.75 : 0.12}
                stroke="#121212"
                strokeWidth="2"
                data-dot
                className="cursor-pointer"
                onMouseEnter={() => setHover(a)}
                onMouseLeave={() => setHover(null)}
                onClick={() => onPick(a)}
              >
                <title>{a.name}</title>
              </circle>
            );
          })}
          {py !== null && (
            <text
              x={PAD.l + 6}
              y={py - 7}
              fontSize="11"
              fontWeight="500"
              fill="#3ecf8e"
              stroke="#121212"
              strokeWidth="4"
              paintOrder="stroke"
              pointerEvents="none"
            >
              Robot at {fmtPrice(price)}/mo pays off above this line
            </text>
          )}
          {sel && (
            <circle
              cx={sx(sel.repeatability)}
              cy={sy(sel.maxRobotPrice)}
              r={r(sel) + 4}
              fill="none"
              stroke="#3ecf8e"
              strokeWidth="2.5"
              pointerEvents="none"
            />
          )}
          {hover && (
            <circle
              cx={sx(hover.repeatability)}
              cy={sy(hover.maxRobotPrice)}
              r={r(hover) + 3}
              fill="none"
              stroke="#ededed"
              strokeWidth="1.5"
              pointerEvents="none"
            />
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
            <Row k="Robot suitability" v={`${hover.fit} / 100`} />
            <Row k="Max robot pay" v={`${fmtPrice(hover.maxRobotPrice)}/mo`} />
            <Row k="Repeatability" v={String(hover.repeatability)} />
            <Row k="Avg wage" v={`$${hover.wageK}K`} />
            <Row k="Site" v={SITE[hover.siteType].label} />
            <Row k="Labor spend" v={fmtMoney(hover.marketM)} />
          </div>
        )}
      </div>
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
