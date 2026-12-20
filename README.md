# faciorobotics.ai

Website for Facio Robotics. Next.js (App Router) + Tailwind CSS, hosted on Vercel.

## Pages

- `/` — home (placeholder until the main site is built)
- `/physical-ai-marketplace` — the Physical AI Marketplace: 233 physical-labor applications across 59 US industries, with labor spend, danger, robot-doability and who is automating each today.

## Data

`src/data/marketplace.json` holds the marketplace dataset, exported from the Facio market deep dive (canvas: 232 applications, five markets) plus rows added here since (abatement removal and bag-out). To update the page, replace that file and redeploy.

## Develop

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Deploy

Import this repository in Vercel (framework preset: Next.js, no settings needed), then add `faciorobotics.ai` under Project → Settings → Domains.
