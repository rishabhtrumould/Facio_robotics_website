<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Website design rules (enforced)

Rule from Rishabh (Dec 24, 2026). No website any agent designs may use these signs of AI slop:

1. Arrows on every button
2. Little dots between words
3. Overused eyebrows
4. Cream backgrounds
5. One italic word in the headline
6. Sparkle icons
7. Everything in a card
8. The word "quiet"
9. Numbered sections
10. Pulsing green dots
11. Blurry glows behind the hero
12. Instrument Serif
13. Colored left borders
14. Three icon cards in a row
15. Pills above the headline
16. The word "real"
17. Made-up stats: every number needs a source, in `data-source="..."` on the element that holds it
18. Two-word sentences
19. Sections fading in on scroll
20. Dithering

`scripts/design-rules.mjs` checks them. It runs before Claude writes or publishes a page (`.claude/settings.json`),
before each commit (`.githooks/pre-commit`) and on pull requests. Codex and ChatGPT: run
`git config core.hooksPath .githooks` once after cloning. Only newly added hits block.
The check matches patterns, so also read the finished page against the list yourself. Never skip it (`--no-verify`),
weaken it or invent a `data-source`. Only Rishabh changes this list.

The same checker lives in the `facio-dashboard` repo. Change both copies together.
