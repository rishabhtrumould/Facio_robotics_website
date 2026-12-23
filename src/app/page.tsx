import { Art, HeroArt, type ArtName } from "@/components/home/Art";

const challenges: { art: ArtName; title: string; body: string; span: string; tall?: boolean }[] = [
  {
    art: "hazard",
    title: "Dangerous work is still done by hand",
    body: "Hazardous waste, live electrical equipment, radiation and harsh chemicals. People still stand next to all of it to get the job done.",
    span: "lg:col-span-7",
    tall: true,
  },
  {
    art: "skipped",
    title: "Important work gets skipped",
    body: "When a task is too risky or too slow for a person, it gets put off. Checks are missed and problems are found late.",
    span: "lg:col-span-5",
    tall: true,
  },
  {
    art: "idle",
    title: "Costly sites wait on risky steps",
    body: "A plant or a building earns only while it runs. Too often it sits idle while a hazardous step is done slowly and carefully by hand.",
    span: "lg:col-span-5",
    tall: true,
  },
  {
    art: "touch",
    title: "Most robots can\u2019t feel",
    body: "Moving a box from A to B is solved. Real work means pushing, pulling, turning and knowing how hard to press.",
    span: "lg:col-span-7",
    tall: true,
  },
  {
    art: "harsh",
    title: "Robots aren\u2019t built for harsh places",
    body: "Wet floors, contamination, heavy loads. Most robots can\u2019t be washed down, so they stay out of the places that need them most.",
    span: "lg:col-span-6",
  },
  {
    art: "many",
    title: "One machine per task doesn\u2019t add up",
    body: "A machine that does a single job sits idle most of the day. Sites need one robot that can take on many jobs.",
    span: "lg:col-span-6",
  },
];

export default function Home() {
  return (
    <>
      <section className="relative isolate overflow-hidden border-b border-line">
        <div className="hero-glow absolute inset-0 -z-10" aria-hidden />
        <div className="hero-grid absolute inset-0 -z-10" aria-hidden />
        <div className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-7xl items-center gap-4 px-5 py-16 sm:px-8 lg:grid-cols-[1.15fr_1fr] lg:py-20">
          <div className="flex flex-col items-start gap-7">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-paper/70 px-3 py-1 text-sm text-mute backdrop-blur">
              <span className="status-dot size-2 rounded-full bg-mint" aria-hidden />
              Robot in development
            </p>
            <h1 className="font-display text-[2.75rem] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-7xl lg:text-[5.25rem]">
              Robots with a sense of touch for dull, dirty and dangerous work.
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-mute sm:text-xl">
              Getting robots deployed doing the physical work people shouldn&rsquo;t have to do.
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-2">
              <a
                href="#challenges"
                className="rounded-full bg-mint px-6 py-3 font-semibold text-black transition-colors hover:bg-mint/85"
              >
                See the challenges
              </a>
              <span className="text-sm text-mute">
                Facio means <span className="text-ink">&ldquo;I make, I do&rdquo;</span>
              </span>
            </div>
          </div>
          <div className="fade-edges mx-auto aspect-square w-full max-w-sm lg:max-w-none lg:scale-125">
            <HeroArt />
          </div>
        </div>
      </section>

      <section id="challenges" className="relative scroll-mt-16">
        <div className="hairline absolute inset-x-0 top-0 h-px" aria-hidden />
        <div className="section-glow absolute inset-x-0 top-0 -z-10 h-96" aria-hidden />
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div className="grid gap-5 lg:grid-cols-2 lg:items-end lg:gap-16">
            <h2 className="font-display text-4xl font-semibold leading-[1.05] tracking-[-0.03em] sm:text-6xl">
              The challenges we see
            </h2>
            <p className="max-w-xl text-lg leading-relaxed text-mute lg:justify-self-end">
              Some of the most important physical work is also the hardest to get done safely. These are the six problems we keep running into.
            </p>
          </div>

          <ul className="mt-12 grid gap-4 sm:mt-16 lg:grid-cols-12">
            {challenges.map((c) => (
              <li key={c.title} className={`flex flex-col overflow-hidden tile rounded-2xl border border-line ${c.span}`}>
                <div className={`dotgrid flex items-center justify-center border-b border-line bg-canvas/70 p-6 ${c.tall ? "h-56 sm:h-72" : "h-56 sm:h-60"}`}>
                  <Art name={c.art} />
                </div>
                <div className="flex flex-col gap-2 p-6 sm:p-8">
                  <h3 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">{c.title}</h3>
                  <p className="max-w-lg leading-relaxed text-mute">{c.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-20 sm:px-8 sm:pb-28">
        <div className="relative overflow-hidden rounded-3xl border border-mint/25 bg-paper">
          <div className="dotgrid absolute inset-0 opacity-60" aria-hidden />
          <div
            className="absolute inset-0 bg-[radial-gradient(60%_120%_at_100%_100%,rgb(62_207_142/0.18),transparent)]"
            aria-hidden
          />
          <div className="relative flex flex-col items-start gap-6 px-6 py-16 sm:px-14 sm:py-24">
            <span className="inline-flex items-center gap-2 rounded-full border border-mint/40 bg-canvas/60 px-3 py-1 text-sm text-mint">
              <span className="status-dot size-2 rounded-full bg-mint" aria-hidden />
              In development
            </span>
            <h2 className="max-w-3xl font-display text-4xl font-semibold leading-[1.05] tracking-[-0.03em] sm:text-6xl">
              We&rsquo;re building a robot to take these on.
            </h2>
            <p className="max-w-xl text-lg leading-relaxed text-mute sm:text-xl">
              One robot with a sense of touch, built to work in the places people shouldn&rsquo;t have to. More soon.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
