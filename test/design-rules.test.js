import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { RULES, check, added, isSite } from "../scripts/design-rules.mjs";

const BAD = {
  "arrows-on-buttons": "<a>Go →</a><button>Book &rarr;</button>",
  "dots-between-words": "<p>Robots · Hospitals</p>",
  "eyebrows": '<p class="eyebrow">A</p><p class="hero-eyebrow">B</p>',
  "cream-background": "<style>body{background:#faf6ee}</style>",
  "italic-headline-word": "<h1>Robots that <em>work</em></h1>",
  "sparkle-icon": "<span>✨</span>",
  "everything-in-a-card": '<section><div class="card">a</div></section>'.repeat(3),
  "word-quiet": "<p>A quiet revolution in care</p>",
  "numbered-sections": "<span>01</span><h2>Why</h2><span>02</span><h2>How</h2>",
  "pulsing-dot": "<style>@keyframes pulse{}</style>",
  "hero-glow": "<style>.g{filter:blur(80px)}</style>",
  "instrument-serif": "<style>h1{font-family:'Instrument Serif'}</style>",
  "colored-left-border": "<style>.n{border-left:4px solid #0a7}</style>",
  "three-icon-cards": '<div class="grid-cols-3">' + '<div class="card"><svg></svg></div>'.repeat(3) + "</div>",
  "pill-above-headline": '<span class="pill">New</span><h1>Facio</h1>',
  "word-real": "<p>Built for real hospitals today</p>",
  "unsourced-stat": "<p>Cuts waiting by 40%</p>",
  "two-word-sentence": "<p>Built different. It moves waste safely.</p>",
  "fade-on-scroll": '<section data-aos="fade-up"></section>',
  "dithering": "<canvas class='dither'></canvas>",
};
const GOOD = `<style>body{background:#fff;color:#111}.x{border-left:1px solid #ddd}.m{backdrop-filter:blur(20px)}</style>
<header><h1>Robots for hazardous hospital work</h1><p>Facio moves waste so that people do not have to.</p>
<a href="#c">Book a visit</a></header><section><h2>How a shift runs</h2>
<p data-source="Rishabh, Dec 2026">Tortuga grew to 150+ robots.</p></section>`;

test("all 20 rules are covered", () => assert.deepEqual(Object.keys(BAD).sort(), RULES.map((r) => r[0]).sort()));
for (const [id, html] of Object.entries(BAD)) test(`catches ${id}`, () => assert.ok(check(html)[id], JSON.stringify(check(html))));
test("clean page passes", () => assert.deepEqual(check(GOOD), {}));
test("tsx comments and arithmetic are not page copy", () =>
  assert.deepEqual(check("// the real width\nconst r = 3 + x;\n<p>Facio moves waste safely</p>", "a.tsx"), {}));
test("old hits do not block, new ones do", () => {
  assert.deepEqual(added("<p>real</p>", "<p>real</p><p>More words here</p>"), {});
  assert.ok(added("<p>real</p>", "<p>real</p><p>real</p>")["word-real"]);
});
test("decks and reports are out of scope", () => {
  assert.equal(isSite("materials/pitch-deck/slides/cover.html"), false);
  assert.equal(isSite("public/dashboard/index.html"), true);
});
const hook = (call) => spawnSync("node", ["scripts/design-rules.mjs", "--hook"], { input: JSON.stringify(call), encoding: "utf8" });
test("hook blocks a bad write and allows a clean one", () => {
  const w = (content, file_path = "/x/site/index.html") => hook({ tool_name: "Write", tool_input: { file_path, content } });
  const bad = w(BAD["word-quiet"]);
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /word-quiet/);
  assert.equal(w(GOOD).status, 0);
  assert.equal(w(BAD["word-quiet"], "/x/notes.md").status, 0);
  assert.equal(hook({ tool_name: "mcp__claude-artifacts__publish_version", tool_input: { content: BAD["sparkle-icon"] } }).status, 2);
});
