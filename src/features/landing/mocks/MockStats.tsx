/** Static snapshot of the Stats screen — discipline score, key metrics, equity curve. */
export function MockStats() {
  return (
    <div className="space-y-3">
      <div className="font-display text-sm text-ink">Stats</div>

      <div className="rounded-lg border border-border bg-surface p-2.5">
        <div className="text-[9px] uppercase tracking-wide text-ink-dim">Discipline score</div>
        <div className="num text-2xl font-semibold text-gold">78%</div>
        <div className="text-[10px] text-ink-faint">4 clean-trade streak · 41 trades</div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <MiniStat label="Win rate" value="54%" tone="ink" />
        <MiniStat label="Avg R" value="+0.42R" tone="win" />
        <MiniStat label="Expectancy" value="+0.23R" tone="ink" />
        <MiniStat label="Profit factor" value="1.86×" tone="win" />
      </div>

      <div className="rounded-lg border border-border bg-surface p-2.5">
        <div className="mb-1 text-[9px] uppercase tracking-wide text-ink-dim">Equity curve (R)</div>
        <MockEquityCurve />
        <div className="mt-1 text-right text-[10px]">
          <span className="text-ink-dim">net </span>
          <span className="num text-win">+9.42R</span>
        </div>
      </div>
    </div>
  )
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: 'ink' | 'win' | 'loss'
}) {
  const t = { ink: 'text-ink', win: 'text-win', loss: 'text-loss' }[tone]
  return (
    <div className="rounded-lg border border-border bg-surface p-2">
      <div className="text-[9px] uppercase tracking-wide text-ink-dim">{label}</div>
      <div className={['num text-base font-semibold', t].join(' ')}>{value}</div>
    </div>
  )
}

function MockEquityCurve() {
  // A pleasing wobble that trends upward — fixed points, sign-aware.
  const points = [0, 0.4, 0.2, 1.1, 0.7, 1.8, 1.5, 2.7, 3.6, 3.1, 4.4, 5.2, 4.8, 6.1, 7.3, 6.8, 8.2, 9.4]
  const w = 240
  const h = 70
  const min = Math.min(0, ...points)
  const max = Math.max(0, ...points)
  const span = max - min || 1
  const x = (i: number) => (i / (points.length - 1)) * w
  const y = (r: number) => h - ((r - min) / span) * h
  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(p).toFixed(1)}`).join(' ')
  const zeroY = y(0)
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" preserveAspectRatio="none">
      <line x1="0" y1={zeroY} x2={w} y2={zeroY} stroke="var(--border)" strokeWidth="1" />
      <path
        d={d}
        fill="none"
        stroke="var(--gold)"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
}
