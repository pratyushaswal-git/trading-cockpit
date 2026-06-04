import { PhoneFrame } from '@/components/PhoneFrame'
import { MockGate } from '@/features/landing/mocks/MockGate'
import { MockLog } from '@/features/landing/mocks/MockLog'
import { MockReview } from '@/features/landing/mocks/MockReview'
import { MockStats } from '@/features/landing/mocks/MockStats'
import type { ReactNode } from 'react'

const STEPS: { n: string; title: string; body: string; mock: ReactNode }[] = [
  {
    n: '01',
    title: 'Gate every trade',
    body: 'A server-validated checklist stands between you and the entry. No ticks, no clean trade.',
    mock: <MockGate />,
  },
  {
    n: '02',
    title: 'Log in seconds',
    body: 'Instrument, direction, entry/SL/TP, setup tags. Planned R:R computes live as you type.',
    mock: <MockLog />,
  },
  {
    n: '03',
    title: 'Review nightly',
    body: 'A bot ping at your local hour walks you through every closed trade. Tag the mistakes.',
    mock: <MockReview />,
  },
  {
    n: '04',
    title: 'See your patterns',
    body: 'Discipline score, expectancy, profit factor, and the mistakes that keep costing you R.',
    mock: <MockStats />,
  },
]

export function HowItWorks() {
  return (
    <section id="how-it-works" className="border-t border-border/60 px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs uppercase tracking-[0.2em] text-gold">How it works</span>
          <h2 className="mt-3 font-display text-3xl tracking-tight text-ink sm:text-4xl">
            Four screens. One habit loop.
          </h2>
          <p className="mt-3 text-ink-dim">
            Cockpit forces the discipline most traders skip — and then shows you the receipts.
          </p>
        </div>

        <div className="mt-14 grid gap-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {STEPS.map((s) => (
            <div key={s.n} className="flex flex-col items-center text-center">
              <div className="num mb-3 text-xs tracking-[0.2em] text-gold">{s.n}</div>
              <PhoneFrame>{s.mock}</PhoneFrame>
              <h3 className="mt-5 font-display text-lg text-ink">{s.title}</h3>
              <p className="mt-2 max-w-xs text-sm text-ink-dim">{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
