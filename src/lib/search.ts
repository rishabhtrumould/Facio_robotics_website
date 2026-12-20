/**
 * Smart search for the Physical AI Marketplace. Runs in the browser, no server.
 *
 * It reads a plain-language query in three passes:
 *  1. Rules pull out filters and sorting ("dangerous", "no robot yet", "over $5B", "biggest").
 *  2. What is left is matched as words against every application, with related words
 *     (asbestos -> abatement, trash -> waste) and spelling slips allowed.
 *  3. Matches are ranked: a hit in the job name counts most, a related word counts less.
 */
import { type App, type Danger, type Doable, type SiteType, fmtMoney, fmtPrice, fmtWorkers, marketplace } from "./marketplace";

export type SortField = "marketM" | "workersK" | "wageK" | "fit" | "maxRobotPrice";

/** One thing the search understood in the query. `src` is the text it came from. */
export interface Understood {
  label: string;
  src: string;
}

export interface SearchResult {
  /** true when the query asked for anything at all */
  active: boolean;
  rows: App[];
  /** relevance by app id; null when the query had no words to match */
  scores: Map<string, number> | null;
  sort: { key: SortField; dir: 1 | -1 } | null;
  understood: Understood[];
  /** spelling fixes applied, e.g. "asbestoss" -> "asbestos" */
  corrected: { from: string; to: string }[];
  /** no row had every word, so rows holding any of the words are shown */
  loose: boolean;
  /** "top 10", "5 best": show only this many */
  limit: number | null;
}

/* ---------- words ---------- */

const STOP = new Set(
  (
    "a an the of for in on at to and or with that which where who is are be do does can could what show me find list " +
    "all any job jobs work task tasks application applications app apps market markets robot robots robotic robotics " +
    "labor labour spend spending us usa american today now yet per each than i we you it its this these those by from " +
    "industry industries sector sectors about like please want need looking look biggest largest top smallest best highest lowest most first only just " +
    "tell give should would will shall may might tackle tackled tackling capture captured capturing scenario scenarios cap size " +
    "good great many much how there have has had get got some into not but more less also when why right worth go after " +
    "target targeting pursue build company companies startup startups opportunity opportunities idea ideas use case cases " +
    "money dollar dollars big large small one ones thing things kind kinds type types currently possible possibly really very"
  ).split(" "),
);

/** Groups of related words. A query word in a group also matches the others, at a lower weight. */
const RELATED: string[][] = [
  ["asbestos", "abatement", "remediation", "hazmat", "decontamination"],
  ["demolition", "demo", "teardown", "stripout", "debris"],
  ["hazmat", "hazardous", "toxic", "chemical", "contaminated", "cbrn"],
  ["trash", "garbage", "rubbish", "refuse", "waste", "dumpster", "bin"],
  ["biohazard", "sharps", "needle", "syringe", "bloodborne"],
  ["hospital", "healthcare", "clinical", "medical", "patient", "evs"],
  ["evs", "environmental", "housekeeping", "janitorial", "janitor", "cleaning", "custodial"],
  ["clean", "cleaning", "janitor", "janitorial", "mop", "scrub", "sanitize", "disinfect", "wash", "washdown"],
  ["haul", "tow", "tug", "cart", "trolley"],
  ["warehouse", "warehousing", "fulfillment", "distribution", "depot"],
  ["pick", "picking", "pack", "packing", "palletizing", "depalletizing", "sorting"],
  ["truck", "trailer", "container", "unloading", "loading", "dock"],
  ["kitchen", "cook", "cooking", "fry", "grill", "restaurant", "chef", "food"],
  ["farm", "farming", "agriculture", "crop", "harvest", "harvesting", "orchard", "greenhouse"],
  ["weld", "welding", "fabrication", "grinding"],
  ["nuclear", "radioactive", "radiation", "radiological", "radwaste", "reactor"],
  ["construction", "building", "jobsite", "contractor", "drywall", "interior"],
  ["laundry", "linen", "textile", "garment"],
  ["elder", "elderly", "senior", "aging", "nursing", "care"],
  ["mine", "mining", "quarry", "underground"],
  ["bomb", "explosive", "ordnance", "eod", "blasting"],
  ["inspect", "inspection", "survey", "rounds", "patrol", "monitoring"],
  ["cold", "freezer", "frozen", "refrigerated", "chill"],
  ["parcel", "package", "postal", "courier", "delivery"],
  ["car", "auto", "automotive", "vehicle", "dealership"],
  ["battery", "ev", "charging"],
  ["airport", "aviation", "aircraft", "baggage", "luggage"],
  ["ship", "shipbuilding", "port", "maritime", "vessel"],
  ["oil", "gas", "petrochemical", "refinery", "rig"],
  ["pharma", "pharmacy", "drug", "medication", "pill"],
  ["lab", "laboratory", "specimen", "sample", "cage"],
  ["fire", "firefighting", "wildfire", "disaster"],
  ["sewer", "wastewater", "sewage", "water"],
  ["solar", "panel", "photovoltaic"],
  ["hotel", "hospitality", "housekeeping", "room"],
  ["retail", "store", "grocery", "shelf", "stocking", "restock"],
  ["datacenter", "server", "rack", "data"],
  ["meat", "poultry", "seafood", "slaughter", "butcher"],
  ["paint", "painting", "coating", "spray"],
  ["semiconductor", "cleanroom", "wafer", "chip"],
  ["steel", "foundry", "metal", "casting", "furnace"],
  ["recycling", "recycle", "mrf", "scrap"],
];

export function stem(w: string): string {
  let s = w;
  if (s.length > 4 && s.endsWith("ies")) s = s.slice(0, -3) + "y";
  else if (s.length > 5 && s.endsWith("ing")) s = s.slice(0, -3);
  else if (s.length > 4 && s.endsWith("ed")) s = s.slice(0, -2);
  else if (s.length > 4 && /(s|x|z|ch|sh)es$/.test(s)) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith("s") && !s.endsWith("ss") && !s.endsWith("us")) s = s.slice(0, -1);
  // stripping -> stripp -> strip
  if (s.length > 4 && s !== w && s[s.length - 1] === s[s.length - 2] && !/[aeiouls]/.test(s[s.length - 1])) s = s.slice(0, -1);
  return s;
}

const words = (s: string) => s.toLowerCase().replace(/[’']/g, "").match(/[a-z0-9]+/g) ?? [];
const stems = (s: string) => words(s).map(stem);

const RELATED_BY_STEM = new Map<string, Set<string>>();
for (const group of RELATED) {
  const g = group.map(stem);
  for (const w of g) {
    const set = RELATED_BY_STEM.get(w) ?? new Set<string>();
    g.forEach((x) => x !== w && set.add(x));
    RELATED_BY_STEM.set(w, set);
  }
}

/* ---------- index ---------- */

const INDUSTRY = new Map(marketplace.industries.map((i) => [i.name, i]));

interface Doc {
  app: App;
  /** best field weight for each word stem in this app */
  w: Map<string, number>;
  name: string;
}

const DOCS: Doc[] = marketplace.apps.map((app) => {
  const ind = INDUSTRY.get(app.industry);
  const fields: [string, number][] = [
    [app.name, 10],
    [app.keywords ?? "", 6],
    [app.tasks, 5],
    [app.industry, 6],
    [app.whoToday, 3],
    [app.dangerWhy, 3],
    [app.socTitle, 3],
    [app.sector, 2],
    [app.doableWhy, 2],
    [ind ? ind.players.map((p) => `${p.name} ${p.what}`).join(" ") : "", 2],
  ];
  const w = new Map<string, number>();
  for (const [text, weight] of fields) for (const t of stems(text)) if ((w.get(t) ?? 0) < weight) w.set(t, weight);
  return { app, w, name: app.name.toLowerCase() };
});

const VOCAB = new Set<string>();
DOCS.forEach((d) => d.w.forEach((_, t) => VOCAB.add(t)));
const KNOWN = new Set<string>([...VOCAB, ...RELATED_BY_STEM.keys()]);

/* ---------- spelling ---------- */

function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

function closest(term: string): string | null {
  if (term.length < 4 || /\d/.test(term)) return null;
  const max = term.length >= 7 ? 2 : 1;
  let best: string | null = null;
  let bestD = max + 1;
  for (const v of KNOWN) {
    if (v.length < 4 || v[0] !== term[0]) continue;
    const d = editDistance(term, v, max);
    if (d < bestD || (d === bestD && best !== null && v.length > best.length && d <= max)) {
      best = v;
      bestD = d;
    }
  }
  return bestD <= max ? best : null;
}

/** How well a word in an application matches a query word: 1 exact, lower for word-start matches. */
function tokenMatch(term: string, token: string, typing: boolean): number {
  if (token === term) return 1;
  // a word still being typed may match the start of any word; a finished one only a near-identical word
  if (term.length >= 3 && token.startsWith(term) && (typing || token.length - term.length <= 2)) return 0.85;
  if (token.length >= 4 && term.startsWith(token) && term.length - token.length <= 2) return 0.8;
  return 0;
}

/** For one query word: every indexed word it can match, with a weight. */
function expand(term: string, typing: boolean): { hits: Map<string, number>; fixed: string | null } {
  const hits = new Map<string, number>();
  const add = (t: string, weight: number) => {
    for (const v of VOCAB) {
      const m = tokenMatch(t, v, typing && t === term) * weight;
      if (m > (hits.get(v) ?? 0)) hits.set(v, m);
    }
  };
  add(term, 1);
  let fixed: string | null = null;
  let base = term;
  if (hits.size === 0 && !RELATED_BY_STEM.has(term)) {
    fixed = closest(term);
    if (fixed) {
      base = fixed;
      add(fixed, 0.9);
    }
  }
  RELATED_BY_STEM.get(base)?.forEach((r) => add(r, 0.45));
  return { hits, fixed };
}

/* ---------- rules: filters and sorting ---------- */

interface Parsed {
  rest: string;
  danger: Danger[];
  doable: Doable[];
  site: SiteType[];
  open: boolean | null;
  tests: ((a: App) => boolean)[];
  sort: SearchResult["sort"];
  limit: number | null;
  understood: Understood[];
}

const CMP = "(over|above|more than|greater than|at least|minimum|min|>=|>|under|below|less than|fewer than|at most|maximum|max|<=|<|up to)";
const NUM = "(\\$?)\\s*(\\d+(?:[.,]\\d+)?)\\s*(billion|bn|b|million|mm|m|thousand|k)?(?![a-z0-9])";
const FIELD = "(workers|people|employees|staff|headcount|wages?|salary|salaries|pay|fit|score|suitability|market cap|market size|markets?|labor spend|spend|in labor|of labor|a month|per month|/ ?mo(?:nth)?|monthly)";

type NumField = "marketM" | "workersK" | "wageK" | "fit" | "maxRobotPrice";

function fieldOf(word: string | undefined, unit: string | undefined, dollar: boolean, value: number): NumField | null {
  const w = word ?? "";
  if (/workers|people|employees|staff|headcount/.test(w)) return "workersK";
  if (/wage|salar|^pay$/.test(w)) return "wageK";
  if (/month|mo$|mo\b/.test(w)) return "maxRobotPrice";
  if (/fit|score|suitab/.test(w)) return "fit";
  if (/market|spend|labor/.test(w)) return "marketM";
  const u = unit ?? "";
  if (/^(b|bn|billion)$/.test(u)) return "marketM";
  if (/^(m|mm|million)$/.test(u)) return dollar ? "marketM" : "workersK";
  if (/^(k|thousand)$/.test(u)) return dollar ? "wageK" : "workersK";
  if (!dollar && value <= 100) return "fit";
  if (dollar && value >= 20000) return "wageK";
  if (dollar && value >= 500) return "maxRobotPrice";
  return null;
}

/** Convert what was typed into the unit the data uses ($M, thousands of workers, $K wage, $ a month). */
function toDataUnit(field: NumField, value: number, unit: string | undefined): number {
  const u = unit ?? "";
  const mult = /^(b|bn|billion)$/.test(u) ? 1e9 : /^(m|mm|million)$/.test(u) ? 1e6 : /^(k|thousand)$/.test(u) ? 1e3 : 1;
  const raw = value * mult;
  if (field === "marketM") return raw / 1e6;
  if (field === "workersK") return raw / 1e3;
  if (field === "wageK") return raw / 1e3;
  return raw;
}

function numLabel(field: NumField, more: boolean, v: number): string {
  switch (field) {
    case "marketM":
      return `Labor spend ${more ? "over" : "under"} ${fmtMoney(v)}`;
    case "workersK":
      return `${more ? "More" : "Fewer"} than ${fmtWorkers(v)} workers`;
    case "wageK":
      return `Wage ${more ? "over" : "under"} $${Math.round(v)}K`;
    case "fit":
      return `Robot suitability ${more ? `${Math.round(v)}+` : `under ${Math.round(v)}`}`;
    default:
      return more ? `Pays a ${fmtPrice(v)} robot` : `Max robot pay under ${fmtPrice(v)}`;
  }
}

function parse(query: string): Parsed {
  const p: Parsed = { rest: " " + query.toLowerCase().replace(/[“”"]/g, " ") + " ", danger: [], doable: [], site: [], open: null, tests: [], sort: null, limit: null, understood: [] };

  /** Run a rule; on a match, cut the text out and record what was understood. */
  const take = (re: RegExp, on: (m: RegExpExecArray) => string | null) => {
    for (let guard = 0; guard < 6; guard++) {
      const m = new RegExp(re.source, "i").exec(p.rest);
      if (!m) return;
      const label = on(m);
      if (label === null) return;
      p.understood.push({ label, src: m[0].trim() });
      p.rest = p.rest.slice(0, m.index) + " " + p.rest.slice(m.index + m[0].length);
    }
  };

  const number = (field: NumField | null, cmp: string, value: string, unit: string | undefined) => {
    if (!field) return null;
    const more = /over|above|more|greater|least|min|>/.test(cmp);
    const v = toDataUnit(field, parseFloat(value.replace(",", "")), unit);
    if (!isFinite(v)) return null;
    p.tests.push((a) => (more ? a[field] >= v : a[field] <= v));
    return numLabel(field, more, v);
  };

  // "top 10", "10 best", "five biggest": keep the word for the sorting rules, take the count
  const COUNT: Record<string, number> = { three: 3, five: 5, ten: 10, twenty: 20 };
  const lim = /\b(?:top|best|first|biggest|largest)\s+(\d{1,3}|three|five|ten|twenty)\b|\b(\d{1,3}|three|five|ten|twenty)\s+(?=(?:best|top|biggest|largest|most|highest|safest|jobs?|markets?|applications?)\b)/.exec(p.rest);
  if (lim) {
    const raw = lim[1] ?? lim[2];
    const n = COUNT[raw] ?? parseInt(raw, 10);
    if (n > 0 && n <= 233) {
      p.limit = n;
      p.understood.push({ label: `Top ${n}`, src: raw });
      const at = lim.index + lim[0].indexOf(raw);
      p.rest = p.rest.slice(0, at) + " " + p.rest.slice(at + raw.length);
    }
  }

  // "pays a $8k robot", "$6k robot", "robot at $6k a month"
  take(new RegExp(`(?:pays?(?: for)?(?: an?)? |afford(?:s)?(?: an?)? )?${NUM}\\s*(?:/ ?mo(?:nth)?|a month|per month|monthly)?\\s*robots?\\b`), (m) =>
    number("maxRobotPrice", "over", m[2], m[3] ?? (parseFloat(m[2]) < 100 ? "k" : undefined)),
  );
  take(new RegExp(`robots?(?: price)?(?: at| of| for)\\s*${NUM}(?:\\s*(?:/ ?mo(?:nth)?|a month|per month|monthly))?`), (m) =>
    number("maxRobotPrice", "over", m[2], m[3] ?? (parseFloat(m[2]) < 100 ? "k" : undefined)),
  );
  // "wage over $60k", "fit above 60"
  take(new RegExp(`${FIELD}\\s*(?:of|is|are)?\\s*${CMP}\\s*${NUM}`), (m) =>
    number(fieldOf(m[1], m[5], m[3] === "$", parseFloat(m[4])), m[2], m[4], m[5]),
  );
  // "over $5B", "under 50k workers", "at least $8k a month"
  take(new RegExp(`${CMP}\\s*${NUM}\\s*${FIELD}?`), (m) => number(fieldOf(m[5], m[4], m[2] === "$", parseFloat(m[3])), m[1], m[3], m[4]));

  // robots today
  take(/\b(no (mobile )?robots?( yet| today| doing (it|this))?|without (a )?robots?|un-?automated|not (yet )?automated|nobody (is )?(doing|automating)( it)?|untapped|white ?space|wide open|open (jobs|markets?|applications|opportunit(y|ies))|still open|still manual)\b/, () => {
    p.open = true;
    return "No mobile robot yet";
  });
  take(/\b(already automated|already (has|have) robots|robots? already( at work| doing (it|this)| deployed)?|where robots (work|are) today)\b/, () => {
    p.open = false;
    return "Robots already at work";
  });

  // robot-doable
  take(/\b(not (yet )?(robot[- ])?doable|robots? can(not|'?t) do( it| yet| today)*|too unstructured|unstructured)\b/, () => {
    p.doable.push("N");
    return "Not yet doable";
  });
  take(/\b(part(ly|ially)( robot[- ])? ?doable|partly)\b/, () => {
    p.doable.push("P");
    return "Partly doable";
  });
  take(
    /\b((robot[- ])?doable( today| now)?|(a )?robots? (can|could) (do|take|handle)( it| on)?( today| now)?|ready (today|now)|ready for robots|feasible( today)?|automatable( today)?|(can|could|should) be (captured|tackled|automated|done|addressed|won)( (with|by) (a )?robots?)?( today| now)?|(tackle|capture|automate|addressable)( with robots)? (today|now))\b/,
    () => {
      p.doable.push("Y");
      return "Robot-doable today";
    },
  );

  // danger
  take(/\b(high[- ]danger|high[- ]risk|most dangerous|dangerous|deadly|lethal|life[- ]threatening|can kill|kill or maim)\b/, () => {
    p.danger.push("H");
    return "High danger";
  });
  take(/\b(medium[- ](danger|risk)|moderate[- ](danger|risk))\b/, () => {
    p.danger.push("M");
    return "Medium danger";
  });
  take(/\b(low[- ](danger|risk)|safest|safe)\b/, () => {
    p.danger.push("L");
    return "Low danger";
  });

  // site
  take(/\b(semi[- ]fixed( sites?)?)\b/, () => {
    p.site.push("semi");
    return "Semi-fixed site";
  });
  take(/\b(fixed sites?|same building|one building|indoors? fixed)\b/, () => {
    p.site.push("fixed");
    return "Fixed site";
  });
  take(/\b(moving sites?|job ?sites? that move|changing sites?)\b/, () => {
    p.site.push("moving");
    return "Moving site";
  });

  // sorting
  const sort = (key: SortField, dir: 1 | -1, label: string) => () => {
    if (p.sort) return null;
    p.sort = { key, dir };
    return label;
  };
  take(/\b(best[- ]paid|highest[- ]paid|highest (wages?|pay|salar(y|ies))|top (wages?|pay))\b/, sort("wageK", -1, "Highest wage first"));
  take(/\b(lowest[- ]paid|lowest (wages?|pay)|cheapest labor)\b/, sort("wageK", 1, "Lowest wage first"));
  take(/\b(most (workers|people|staff)|biggest workforce|largest workforce)\b/, sort("workersK", -1, "Most workers first"));
  take(/\b(best (robot )?(fit|suited)|most suitable|best for (a )?robots?|highest (fit|score|suitability)|easiest)\b/, sort("fit", -1, "Best robot fit first"));
  take(/\b(highest (max )?robot pay|pays? (a robot )?(the )?most|most a robot (can|could) charge)\b/, sort("maxRobotPrice", -1, "Highest robot pay first"));
  take(/\b(best|most (promising|attractive|suitable)|strongest|ideal)\b/, sort("fit", -1, "Best robot fit first"));
  take(/\b(biggest|largest|top|highest spend|most (money|labor|spend))\b/, sort("marketM", -1, "Largest labor spend first"));
  take(/\b(smallest|niche)\b/, sort("marketM", 1, "Smallest labor spend first"));

  return p;
}

/* ---------- search ---------- */

const NAMES = new Map(marketplace.apps.map((a) => [a.name.toLowerCase(), a]));
const NONE: SearchResult = { active: false, rows: marketplace.apps, scores: null, sort: null, understood: [], corrected: [], loose: false, limit: null };

export function search(query: string): SearchResult {
  const q = query.trim();
  if (!q) return NONE;

  // a full job name (a dot picked on the chart) shows just that job
  const exact = NAMES.get(q.toLowerCase());
  if (exact) return { ...NONE, active: true, rows: [exact], scores: new Map([[exact.id, 1]]) };

  const p = parse(q);
  const pool = DOCS.filter(
    ({ app: a }) =>
      (!p.danger.length || p.danger.includes(a.danger)) &&
      (!p.doable.length || p.doable.includes(a.doable)) &&
      (!p.site.length || p.site.includes(a.siteType)) &&
      (p.open === null || a.open === p.open) &&
      p.tests.every((t) => t(a)),
  );

  const terms = [...new Set(stems(p.rest).filter((t) => !STOP.has(t) && t.length > 1))];
  // "top 10" with no order asked for means the ten largest
  const sort = p.sort ?? (p.limit ? ({ key: "marketM", dir: -1 } as const) : null);
  const base = { active: true, sort, understood: p.understood, limit: p.limit };
  if (!terms.length) return { ...base, rows: pool.map((d) => d.app), scores: null, corrected: [], loose: false };

  // the last word may still be being typed, unless the query ends in a space
  const typing = !/\s$/.test(query);
  let expanded = terms.map((t, i) => ({ t, ...expand(t, typing && i === terms.length - 1) }));
  // in a full question, words that appear in no job ("tell", "scenarios") are noise, not requirements
  const known = expanded.filter((e) => e.hits.size > 0);
  if (known.length < expanded.length && (p.understood.length > 0 || terms.length >= 3)) {
    if (!known.length) return { ...base, rows: pool.map((d) => d.app), scores: null, corrected: [], loose: false };
    expanded = known;
  }
  const corrected = expanded.filter((e) => e.fixed).map((e) => ({ from: e.t, to: e.fixed as string }));
  const phrase = words(p.rest).join(" ");

  const scored = pool.map((d) => {
    let total = 0;
    let matched = 0;
    for (const e of expanded) {
      let best = 0;
      e.hits.forEach((mw, token) => {
        const fw = d.w.get(token);
        // a related word only counts where the job itself is described, not in company or sector text
        if (fw && (mw >= 0.5 || fw >= 3) && fw * mw > best) best = fw * mw;
      });
      if (best > 0) matched++;
      total += best;
    }
    if (phrase.length > 3 && d.name.includes(phrase)) total += 15;
    return { d, total, matched };
  });

  let hits = scored.filter((s) => s.matched === expanded.length);
  let loose = false;
  if (!hits.length) {
    hits = scored.filter((s) => s.matched > 0);
    loose = hits.length > 0;
  }
  hits.sort((a, b) => b.matched - a.matched || b.total - a.total || b.d.app.marketM - a.d.app.marketM);
  return {
    ...base,
    rows: hits.map((h) => h.d.app),
    scores: new Map(hits.map((h) => [h.d.app.id, h.matched * 1000 + h.total])),
    corrected,
    loose,
  };
}

/** Example searches shown under the box. */
export const EXAMPLES = [
  "10 best jobs to tackle with robots today",
  "jobs over $5 billion that can be captured today",
  "dangerous jobs with no robot yet",
  "hospital waste",
  "asbestos",
  "pays a $8K robot",
  "best paid in manufacturing",
];
