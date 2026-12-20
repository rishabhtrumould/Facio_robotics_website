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
  lf: number;
  loadedHourly: number;
  soc: string;
  socTitle: string;
  repeatability: number;
  repeatParts: Record<string, number>;
  siteType: SiteType;
  siteHours: number;
  siteHoursLabel: string;
  sites: number;
  sitesSource: string;
  sitesSourced: boolean;
  ftePerSite: number;
  robotsPerSite: number;
  utilization: number;
  laborPerRobot: number;
  maxRobotPrice: number;
  fit: number;
  /** extra words the search should match, not shown on the page */
  keywords?: string;
}

export type SiteType = "fixed" | "semi" | "moving";

export interface Bundle {
  industry: string;
  sector: string;
  tasks: number;
  siteType: SiteType;
  hoursLabel: string;
  sites: number;
  ftePerSite: number;
  robotsPerSite: number;
  utilization: number;
  maxRobotPrice: number;
  bestSingle: string;
  bestSinglePrice: number;
}

export interface FitModel {
  paidHoursPerFte: number;
  robotAvailability: number;
  robotSpeed: number;
  coverage: Record<Doable, number>;
  siteFactor: Record<SiteType, number>;
  customerSavings: number;
  priceFloor: number;
  priceCap: number;
  fitWeights: { economics: number; repeatability: number };
  sources: string[];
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
  bundles: Bundle[];
  fitModel: FitModel;
};

export const SITE_COLOR: Record<SiteType, string> = {
  fixed: "#00a888",
  semi: "#338ced",
  moving: "#d28e05",
};

export const SITE: Record<SiteType, { label: string; desc: string }> = {
  fixed: { label: "Fixed site", desc: "Same building every day" },
  semi: { label: "Semi-fixed", desc: "One large site or a few nearby sites" },
  moving: { label: "Moving site", desc: "The workplace changes week to week" },
};

/** Monthly price: "$12K" / "$9.5K" / "$950" */
export function fmtPrice(v: number): string {
  if (v >= 1000) return "$" + (v / 1000).toFixed(v >= 10000 ? 0 : 1) + "K";
  return "$" + Math.round(v);
}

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

/** Validated ordinal ramp (dark surface): Low -> Medium -> High. */
export const DANGER_COLOR: Record<Danger, string> = {
  L: "#F59A6A",
  M: "#DE5A2C",
  H: "#C2321F",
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
