import data from "@/data/marketplace.json";

export type Danger = "H" | "M" | "L";
export type Doable = "Y" | "P" | "N";

export interface App {
  id: string;
  rank: number;
  name: string;
  tasks: string;
  industry: string;
  sector: string;
  workersK: number;
  wageK: number;
  marketM: number;
  danger: Danger;
  dangerWhy: string;
  doable: Doable;
  doableWhy: string;
  whoToday: string;
  open: boolean;
  valueBeyondLabor: string;
  automatedShare: number;
  automatedM: number;
  automatedBasis: string;
  sourced: boolean;
  basis: string;
}

export interface Industry {
  num: number;
  name: string;
  sector: string;
  why: string;
  players: { name: string; what: string; funding: string; scale: string }[];
  takeaways: string[];
}

export const marketplace = data as unknown as {
  updated: string;
  stats: Record<string, string | number>;
  focusMarkets: { name: string; status: string; laborB: number; addressableB: number }[];
  methodology: {
    note: string;
    validation: string[];
    keyAssumptions: { category: string; item: string; assumption: string; kind: string }[];
  };
  industries: Industry[];
  apps: App[];
};

export const DANGER: Record<Danger, { label: string; short: string; desc: string }> = {
  H: { label: "High danger", short: "High", desc: "Can kill or maim" },
  M: { label: "Medium danger", short: "Medium", desc: "Routine injury" },
  L: { label: "Low danger", short: "Low", desc: "Little physical risk" },
};

export const DOABLE: Record<Doable, { label: string; short: string; desc: string }> = {
  Y: { label: "Robot-doable today", short: "Yes", desc: "Same motion, similar items, known places" },
  P: { label: "Partly doable", short: "Partly", desc: "Repeatable core, irregular parts" },
  N: { label: "Not yet doable", short: "No", desc: "Unstructured work" },
};

/** Validated ordinal ramp (light surface): Low -> Medium -> High. */
export const DANGER_COLOR: Record<Danger, string> = {
  L: "#F59A6A",
  M: "#DE5A2C",
  H: "#A3261A",
};

export const SECTORS = [...new Set(marketplace.apps.map((a) => a.sector))];

/** $ millions -> "$1.2B" / "$480M" */
export function fmtMoney(m: number): string {
  if (m >= 1000) {
    const b = m / 1000;
    return `$${b >= 100 ? Math.round(b) : b >= 10 ? Math.round(b) : b.toFixed(1)}B`;
  }
  if (m >= 1) return `$${Math.round(m)}M`;
  if (m > 0) return `$${(m * 1000).toFixed(0)}K`;
  return "$0";
}

/** thousands -> "1.2M" / "480K" */
export function fmtWorkers(k: number): string {
  if (k >= 1000) return `${(k / 1000).toFixed(1)}M`;
  if (k >= 10) return `${Math.round(k)}K`;
  if (k >= 1) return `${k.toFixed(1).replace(/\.0$/, "")}K`;
  return `${Math.round(k * 1000)}`;
}

export const sum = (xs: App[], f: (a: App) => number) => xs.reduce((s, a) => s + f(a), 0);
