import { Reticle } from '@/components/Reticle'

const PORTFOLIO_URL = 'https://pratyush-software-portfolio.vercel.app/'

export function Footer({ botUrl }: { botUrl: string }) {
  return (
    <footer className="border-t border-border/60 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-xs text-ink-faint">
          <Reticle size={18} />
          <span>© {new Date().getFullYear()} Cockpit · Built by Pratyush</span>
        </div>
        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <a
            href={PORTFOLIO_URL}
            target="_blank"
            rel="noreferrer"
            className="text-ink-dim transition hover:text-gold"
          >
            Portfolio
          </a>
          <a
            href={botUrl}
            target="_blank"
            rel="noreferrer"
            className="text-ink-dim transition hover:text-gold"
          >
            Open the bot
          </a>
          <a href="#hero" className="text-ink-dim transition hover:text-gold">
            Back to top
          </a>
        </nav>
      </div>
    </footer>
  )
}
