import Link from "next/link";

export default function Home() {
  return (
    <section className="mx-auto flex max-w-7xl flex-col items-start gap-8 px-5 py-28 sm:px-8 sm:py-40">
      <span className="rounded-full border border-line bg-paper px-3 py-1 font-mono text-xs uppercase tracking-[0.12em] text-mute">Facio means &ldquo;I make, I do&rdquo;</span>
      <h1 className="max-w-4xl font-display text-5xl font-medium leading-[1.02] tracking-[-0.03em] sm:text-7xl">
        Robots with a sense of touch for dull, dirty and dangerous work.
      </h1>
      <p className="max-w-2xl text-lg text-mute">
        Getting robots deployed doing the physical work people shouldn&rsquo;t have to do.
      </p>
      <Link
        href="/physical-ai-marketplace"
        className="group inline-flex items-center gap-2 rounded-md bg-mint px-5 py-2.5 font-medium text-black transition hover:bg-mint/85"
      >
        Explore the Physical AI Marketplace
        <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
      </Link>
    </section>
  );
}
