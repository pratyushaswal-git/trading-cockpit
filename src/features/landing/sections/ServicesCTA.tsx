const PORTFOLIO_URL = 'https://pratyush-software-portfolio.vercel.app/'

/** Services pitch above the footer. */
export function ServicesCTA() {
  return (
    <section className="px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="relative overflow-hidden rounded-3xl border border-gold/30 bg-surface p-8 sm:p-12">
          {/* faint gold corner glow */}
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gold/15 blur-3xl" />
          <div className="relative grid items-center gap-6 md:grid-cols-[1.4fr_1fr]">
            <div>
              <span className="text-xs uppercase tracking-[0.2em] text-gold">For founders & builders</span>
              <h2 className="mt-3 font-display text-3xl tracking-tight text-ink sm:text-4xl">
                Need software built like this?
              </h2>
              <p className="mt-3 max-w-xl text-base text-ink-dim sm:text-lg">
                I take on contract work — Telegram Mini Apps, full-stack web, AI-driven products. If
                you have an idea you want shipped, let's talk.
              </p>
            </div>
            <div className="flex md:justify-end">
              <a
                href={PORTFOLIO_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-full items-center justify-center rounded-xl bg-gold px-6 py-3.5 text-base font-medium text-bg transition motion-safe:hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98] md:w-auto"
              >
                View portfolio →
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
