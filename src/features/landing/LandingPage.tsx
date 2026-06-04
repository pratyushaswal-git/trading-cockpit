import { Reticle } from '@/components/Reticle'
import { GrainOverlay } from '@/components/GrainOverlay'
import { TelegramButton } from '@/components/TelegramButton'
import { Hero } from './sections/Hero'
import { HowItWorks } from './sections/HowItWorks'
import { Features } from './sections/Features'
import { BotCTA } from './sections/BotCTA'
import { ServicesCTA } from './sections/ServicesCTA'
import { Footer } from './sections/Footer'

const BOT_USERNAME = import.meta.env.VITE_TG_BOT_USERNAME ?? 'cockpit_bot'
const BOT_URL = `https://t.me/${BOT_USERNAME}`

export function LandingPage() {
  return (
    <div className="relative min-h-full overflow-x-hidden bg-bg text-ink" style={{ scrollBehavior: 'smooth' }}>
      <GrainOverlay />
      <TopNav botUrl={BOT_URL} />
      <main className="relative z-10">
        <Hero botUrl={BOT_URL} />
        <HowItWorks />
        <Features />
        <BotCTA botUrl={BOT_URL} />
        <ServicesCTA />
      </main>
      <Footer botUrl={BOT_URL} />
    </div>
  )
}

function TopNav({ botUrl }: { botUrl: string }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/40 bg-bg/70 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <a href="#hero" className="flex items-center gap-2">
          <Reticle size={26} />
          <span className="hidden font-display text-base tracking-tight text-ink sm:inline">Cockpit</span>
        </a>
        <div className="flex items-center gap-4">
          <a
            href="#how-it-works"
            className="hidden text-sm text-ink-dim transition hover:text-ink sm:inline"
          >
            How it works
          </a>
          <TelegramButton href={botUrl} size="sm">
            Open in Telegram
          </TelegramButton>
        </div>
      </div>
    </header>
  )
}
