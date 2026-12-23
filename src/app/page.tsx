const challenges = [
  {
    title: "Dangerous work is still done by hand",
    body: "Hazardous waste, live electrical equipment, radiation and harsh chemicals. People still stand next to all of it to get the job done.",
  },
  {
    title: "Important work gets skipped",
    body: "When a task is too risky or too slow for a person, it gets put off. Checks are missed and problems are found late.",
  },
  {
    title: "Costly sites wait on risky steps",
    body: "A plant or a building earns only while it runs. Too often it sits idle while a hazardous step is done slowly and carefully by hand.",
  },
  {
    title: "Most robots can\u2019t feel",
    body: "Moving a box from A to B is solved. Real work means pushing, pulling, turning and knowing how hard to press.",
  },
  {
    title: "Robots aren\u2019t built for harsh places",
    body: "Wet floors, contamination, heavy loads. Most robots can\u2019t be washed down, so they stay out of the places that need them most.",
  },
  {
    title: "One machine per task doesn\u2019t add up",
    body: "A machine that does a single job sits idle most of the day. Sites need one robot that can take on many jobs.",
  },
];

export default function Home() {
  return (
    <>
      <section className="mx-auto flex max-w-7xl flex-col items-start gap-8 px-5 py-24 sm:px-8 sm:py-36">
        <span className="rounded-full border border-line bg-paper px-3 py-1 font-mono text-xs uppercase tracking-[0.12em] text-mute">Facio means &ldquo;I make, I do&rdquo;</span>
        <h1 className="max-w-4xl font-display text-5xl font-medium leading-[1.02] tracking-[-0.03em] sm:text-7xl">
          Robots with a sense of touch for dull, dirty and dangerous work.
        </h1>
        <p className="max-w-2xl text-lg text-mute">
          Getting robots deployed doing the physical work people shouldn&rsquo;t have to do.
        </p>
      </section>

      <section className="border-t border-line">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <h2 className="max-w-3xl font-display text-3xl font-medium tracking-[-0.02em] sm:text-5xl">
            The challenges we see
          </h2>
          <p className="mt-4 max-w-2xl text-lg text-mute">
            Some of the most important physical work is also the hardest to get done safely.
          </p>
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {challenges.map((c, i) => (
              <li key={c.title} className="flex flex-col gap-3 rounded-lg border border-line bg-paper p-6">
                <span className="font-mono text-xs text-mint">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="text-xl font-medium tracking-[-0.01em]">{c.title}</h3>
                <p className="text-mute">{c.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-5 py-20 sm:px-8 sm:py-28">
          <span className="rounded-full border border-mint/40 px-3 py-1 font-mono text-xs uppercase tracking-[0.12em] text-mint">In development</span>
          <h2 className="max-w-3xl font-display text-3xl font-medium tracking-[-0.02em] sm:text-5xl">
            We&rsquo;re building a robot to take these on.
          </h2>
          <p className="max-w-2xl text-lg text-mute">
            One robot with a sense of touch, built to work in the places people shouldn&rsquo;t have to. More soon.
          </p>
        </div>
      </section>
    </>
  );
}
