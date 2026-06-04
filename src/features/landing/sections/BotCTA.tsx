import { TelegramButton } from '@/components/TelegramButton'
import { Reticle } from '@/components/Reticle'

/** Mid-page "ready to start" Telegram CTA band — sits between Features and ServicesCTA. */
export function BotCTA({ botUrl }: { botUrl: string }) {
  return (
    <section className="border-t border-border/60 px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
      <div className="mx-auto flex max-w-4xl flex-col items-center gap-6 text-center">
        <Reticle size={44} />
        <h2 className="font-display text-3xl tracking-tight text-ink sm:text-4xl">
          Ready to enforce your own rules?
        </h2>
        <p className="max-w-xl text-base text-ink-dim sm:text-lg">
          Open Cockpit inside Telegram. Your first trade and your discipline score are seconds away.
        </p>
        <TelegramButton href={botUrl} size="lg">
          Open in Telegram
        </TelegramButton>
        <p className="text-xs text-ink-faint">Free. No card. Opens inside Telegram.</p>
      </div>
    </section>
  )
}
