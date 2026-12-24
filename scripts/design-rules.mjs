// Rishabh's 20 "AI slop" website rules, enforced. Rule text: AGENTS.md, "Website design rules".
//   --hook          Claude Code PreToolUse: reads the tool call on stdin, exit 2 blocks it
//   --staged        git pre-commit: checks staged website files against HEAD
//   --base <ref>    CI: checks website files changed since <ref>
//   <file...>       lists every hit in the files, old ones included
// Only NEW hits block, so older pages stay editable.
import { readFileSync, existsSync, realpathSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SITE = /\.(html?|css|scss|jsx|tsx|vue|svelte|astro)$/i;
// Decks, memos and research reports are not websites; tests hold deliberate bad examples.
const SKIP = /(^|\/)(materials|tests?|node_modules)\//;
export const isSite = (p) => SITE.test(p) && !SKIP.test(p);

const all = (s, re) => [...s.matchAll(re)].map((m) => m[0]);
const atLeast = (n, hits) => (hits.length >= n ? hits : []);
const attr = (word) => new RegExp(`class(?:Name)?=["'{\`][^"'\`>]*\\b(?:${word})\\b[^"'\`>]*`, "gi");

function visible(src, css, code) {
  if (css) return "";
  // Code comments in .tsx/.jsx are not page copy.
  return (code ? src.replace(/(^|\s)\/\/[^\n]*/g, "$1") : src)
    .replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, " ")
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/^---\n[\s\S]*?\n---/, " ")
    // Inline tags stay inside the sentence; block tags end it.
    .replace(/<\/?(?:b|strong|em|i|span|a|u|small|mark)\b[^>]*>/gi, "")
    .replace(/<[^>]+>/g, "\n")
    .replace(/&middot;|&#183;/g, "·").replace(/&bull;/g, "•").replace(/&nbsp;/g, " ");
}

function isCream(v) {
  if (/\b(cornsilk|ivory|beige|linen|oldlace|floralwhite|antiquewhite|seashell|papayawhip|blanchedalmond)\b/i.test(v)) return true;
  const rgbs = [];
  for (const [, h] of v.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) {
    const f = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
    rgbs.push([0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)));
  }
  for (const m of v.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/gi)) rgbs.push(m.slice(1, 4).map(Number));
  return rgbs.some(([r, g, b]) => r >= 235 && g >= 222 && b >= 195 && r >= g && g > b && r - b >= 7);
}

export const RULES = [
  ["arrows-on-buttons", "Arrows on every button (one on the page is the limit)", (s) =>
    atLeast(2, all(s, /<(a|button)\b[^>]*>(?:(?!<\/\1>)[\s\S])*?(?:[→↗➔➜›»]|&rarr;|&#8594;|<Arrow(?:Up)?Right)(?:(?!<\/\1>)[\s\S])*?<\/\1>/gi))],
  ["dots-between-words", "Little dots between words", (s, t) => all(t, /[^\s·•]+[ \t]*·[ \t]*[^\s·•]+|[^\s·•]+[ \t]+•[ \t]+[^\s·•]+/g)],
  ["eyebrows", "Overused eyebrows (one on the page is the limit)", (s) => atLeast(2, all(s, attr("[\\w-]*(?:eyebrow|kicker|overline)[\\w-]*")))],
  ["cream-background", "Cream background", (s) => [
    ...all(s, /(?:background(?:-color)?|--[\w-]*(?:bg|background|paper|canvas|surface)[\w-]*)\s*:\s*[^;}"]+/gi).filter(isCream),
    ...all(s, /\bbg-(?:amber|orange|yellow)-50\b|\bbg-\[#[0-9a-f]{3,6}\]/gi).filter((x) => !x.includes("[") || isCream(x))]],
  ["italic-headline-word", "One italic word in the headline", (s) =>
    all(s, /<h[12]\b[^>]*>(?:(?!<\/h[12]>)[\s\S])*?(?:<(?:em|i)\b|\bitalic\b)/gi)],
  ["sparkle-icon", "Sparkle icon", (s) => all(s, /[✨✦✧]|<Sparkles?\b|\b(?:fa|lucide|icon|bi|ti)-(?:sparkles?|stars)\b/gi)],
  ["everything-in-a-card", "Everything in a card (at least half the sections use cards)", (s) => {
    const sec = all(s, /<section\b[\s\S]*?<\/section>/gi);
    const c = sec.filter((x) => attr("[\\w-]*card[\\w-]*").test(x) || /<Card\b/.test(x));
    return sec.length >= 3 && c.length * 2 >= sec.length ? c.map((x) => x.slice(0, 60)) : [];
  }],
  ["word-quiet", 'The word "quiet"', (s, t) => all(t, /\bquiet(?:ly|er)?\b/gi)],
  ["numbered-sections", "Numbered sections", (s) => atLeast(2, [
    ...all(s, />\s*0\d\s*[.\/)—–-]?\s*</g), ...all(s, /<h[1-4]\b[^>]*>\s*(?:0\d\b|\d{1,2}[.)])/gi)])],
  ["pulsing-dot", "Pulsing dot", (s) => [
    ...all(s, /\banimate-ping\b|@keyframes\s+[\w-]*(?:pulse|ping|blink)[\w-]*/gi),
    ...all(s, attr("animate-pulse")).filter((x) => /rounded-full/.test(x))]],
  ["hero-glow", "Blurry glow behind the hero", (s) => [
    ...all(s, /(?<!backdrop-)filter\s*:\s*[^;}]*\bblur\(\s*(?:[2-9]\d|\d{3,})(?:\.\d+)?px/gi),
    ...all(s, /(?<![\w-])blur-(?:2xl|3xl|\[\d{2,}px\])/g),
    ...all(s, /radial-gradient\([^;]*?(?:transparent|rgba\([^)]*,\s*0?\.?0*\))/gi)]],
  ["instrument-serif", "Instrument Serif", (s) => all(s, /Instrument[\s+_-]?Serif/gi)],
  ["colored-left-border", "Colored left border", (s) => [
    ...all(s, /border-left(?:-color)?\s*:\s*[^;}"]+/gi).filter((x) => /#|rgb|hsl|var\(|oklch|\b(?!solid|none|transparent|inherit|dashed|dotted|px|left|border|color)[a-z]{3,}\b/i.test(x) && !/:\s*(?:0|none|1px)\b/i.test(x)),
    ...all(s, /\bborder-l-(?:[248]|\[\d+px\])(?![\w-])/g)]],
  ["three-icon-cards", "Three icon cards in a row", (s) =>
    /grid-cols-3\b|repeat\(\s*3\s*,/.test(s) ? all(s, /<(?:div|article|li|a)\b[^>]*class(?:Name)?=["'][^"']*card[^"']*["'][^>]*>\s*(?:<(?:div|span)\b[^>]*>\s*)?<(?:svg|i\b|img\b[^>]*icon|[A-Z]\w*Icon)/gi).slice(2) : []],
  ["pill-above-headline", "Pill above the headline", (s) =>
    all(s, /class(?:Name)?=["'][^"']*(?:\b(?:pill|badge|chip)\b|-(?:pill|badge|chip)\b|rounded-full)[^"']*["'](?:(?!<h[1-6]\b|<\/(?:nav|header)>)[\s\S]){0,300}<h1\b/gi)],
  ["word-real", 'The word "real"', (s, t) => all(t, /\breal\b/gi)],
  ["unsourced-stat", 'Stat with no source (put data-source="where it comes from" on the element that holds the number)', (s, t, css, code) => {
    if (css) return [];
    const bare = s.replace(/<(\w+)\b[^>]*\bdata-source=["'][^"']{4,}["'][^>]*>[\s\S]*?<\/\1>/gi, " ");
    return all(visible(bare, false, code), /(?:\$\s?\d[\d,.]*\s?(?:[KMB]\b|million|billion)?|\b\d[\d,.]*\s?(?:%|x\b|[KMB]\b\+?)|\b\d[\d,.]*\+(?!\+))/g);
  }],
  ["two-word-sentence", "Two-word sentence", (s, t) => all(t, /(?:^|(?<=[.!?]\s))[ \t]*[A-Z][\w’'-]*[ \t]+[\w’'-]+[.!](?=\s|$)/gm)],
  ["fade-on-scroll", "Sections fading in on scroll", (s) => [
    ...all(s, /\bdata-aos\b|\bwhileInView\b|animation-timeline\s*:\s*view|\bScrollTrigger\b|\bScrollReveal\b/g),
    ...(/opacity/.test(s) ? all(s, /new\s+IntersectionObserver/g) : [])]],
  ["dithering", "Dithering", (s) => all(s, /\bdither\w*|\bbayer\w*|floyd-?steinberg/gi)],
];

export function check(src, name = "page.html") {
  const css = /\.s?css$/i.test(name);
  const code = /\.[jt]sx$/i.test(name);
  const t = visible(src, css, code);
  const out = {};
  for (const [id, , find] of RULES) {
    const hits = find(src, t, css, code);
    if (hits.length) out[id] = hits.map((h) => h.replace(/\s+/g, " ").trim().slice(0, 90));
  }
  return out;
}

// Hits in `after` that `before` did not already have.
export function added(before, after, name) {
  const a = check(before, name), b = check(after, name), out = {};
  for (const id in b) {
    const old = [...(a[id] || [])];
    const fresh = b[id].filter((h) => { const i = old.indexOf(h); if (i < 0) return true; old.splice(i, 1); return false; });
    if (fresh.length && b[id].length > (a[id] || []).length) out[id] = fresh;
  }
  return out;
}

const report = (name, hits) => Object.entries(hits).map(([id, h]) =>
  `  ${name}: ${RULES.find((r) => r[0] === id)[1]} [${id}]\n      ${h.slice(0, 3).join("\n      ")}`).join("\n");

const read = (p) => (p && existsSync(p) ? readFileSync(p, "utf8") : "");
const swap = (s, o, n, every) => (every ? s.split(o).join(n) : s.replace(o, () => n));

// Turns a tool call into [name, before, after] checks.
export function fromTool({ tool_name: tool = "", tool_input: i = {} }) {
  const p = i.file_path || "";
  if (tool === "Write") return isSite(p) ? [[p, read(p), i.content || ""]] : [];
  if (tool === "Edit" || tool === "MultiEdit") {
    if (!isSite(p)) return [];
    const before = read(p);
    const after = (i.edits || [i]).reduce((s, e) => (e.old_string ? swap(s, e.old_string, e.new_string || "", e.replace_all) : s + (e.new_string || "")), before);
    return [[p, before, after]];
  }
  if (tool.endsWith("__publish_version")) return [["index.html", "", i.content || ""]];
  if (tool.endsWith("__edit_version") && (!i.path || isSite(i.path)))
    return (i.edits || []).map((e) => [i.path || "index.html", e.old_text || "", e.new_text || ""]);
  if (tool.endsWith("__publish_files"))
    return (i.files || []).filter((f) => f.path && isSite(f.as || "") && !SKIP.test(f.path)).map((f) => [f.as, "", read(f.path)]);
  return [];
}

function finish(jobs, code) {
  const text = jobs.map(([n, b, a]) => report(n, added(b, a, n))).filter(Boolean).join("\n");
  if (!text) return;
  console.error(`Blocked by Rishabh's website design rules (AGENTS.md, "Website design rules"):\n${text}\nFix these and try again. Do not work around or weaken the check; if a hit is wrong, ask Rishabh.`);
  process.exitCode = code;
}

function main(args) {
  const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 1e8, stdio: ["ignore", "pipe", "ignore"] });
  const show = (ref) => { try { return git("show", ref); } catch { return ""; } };
  const names = (...a) => git("diff", "--name-only", "-z", "--no-renames", "--diff-filter=AM", ...a).split("\0").filter(isSite);
  if (args[0] === "--hook") finish(fromTool(JSON.parse(readFileSync(0, "utf8"))), 2);
  else if (args[0] === "--staged") finish(names("--cached").map((f) => [f, show(`HEAD:${f}`), show(`:${f}`)]), 1);
  else if (args[0] === "--base") {
    const base = git("merge-base", args[1], "HEAD").trim();
    finish(names(base, "HEAD").map((f) => [f, show(`${base}:${f}`), show(`HEAD:${f}`)]), 1);
  } else for (const f of args) console.log(report(f, check(read(f), f)) || `  ${f}: clean`);
}
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
