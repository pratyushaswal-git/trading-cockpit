import { TelegramButton } from '@/components/TelegramButton'
import { PhoneFrame } from '@/components/PhoneFrame'
import { MockStats } from '@/features/landing/mocks/MockStats'

export function Hero({ botUrl }: { botUrl: string }) {
  return (
    <section
      id="hero"
      className="relative isolate flex flex-col items-center px-4 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-16 lg:px-8 lg:pb-32"
    >
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 md:grid-cols-[1.1fr_0.9fr]">
        <div className="text-center md:text-left">
          <span className="inline-block rounded-full border border-gold/30 bg-gold/5 px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-gold">
            Telegram Mini App
          </span>
          <h1 className="mt-5 font-display text-4xl leading-[1.05] tracking-tight text-ink sm:text-5xl lg:text-6xl">
            Trade with discipline.
            <br />
            <span className="text-gold">Not impulse.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base text-ink-dim sm:text-lg md:mx-0">
            Cockpit gates every trade behind your setup checklist, logs it in seconds, and surfaces
            the repeated mistakes that cost you money. Built for discretionary traders who already
            know their rules — and want to actually follow them.
          </p>
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:gap-4 md:items-start md:justify-start">
            <TelegramButton href={botUrl} size="lg">
              Open in Telegram
            </TelegramButton>
            <a
              href="#how-it-works"
              className="inline-flex items-center justify-center rounded-full border border-border bg-surface-2 px-6 py-3 text-sm text-ink transition motion-safe:hover:-translate-y-0.5 hover:border-gold-dim"
            >
              See how it works ↓
            </a>
          </div>
          <p className="mt-4 text-xs text-ink-faint">Free. No card. Opens inside Telegram.</p>
        </div>

        {/* Floating mock on the right, desktop only */}
        <div className="relative hidden md:block">
          <div className="absolute -inset-10 -z-10 rounded-full bg-gold/10 blur-3xl" />
          <div className="motion-safe:rotate-[2deg] motion-safe:hover:rotate-0 motion-safe:transition motion-safe:duration-500">
            <PhoneFrame>
              <MockStats />
            </PhoneFrame>
          </div>
        </div>
      </div>
    </section>
  )
}
