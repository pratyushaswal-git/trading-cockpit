import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Card, Spinner, StatCard } from '@/components/ui'
import { formatPct, formatR } from '@/lib/format'
import type { ApiStats } from '@/lib/api'

export function StatsPage() {
  const stats = useQuery({ queryKey: ['stats'], queryFn: api.stats })
  if (stats.isLoading || !stats.data) return <Spinner label="Crunching stats…" />
  const s = stats.data

  return (
    <div className="space-y-4">
      <h1 className="font-display text-lg text-ink">Stats</h1>

      <StatCard
        label="Discipline score"
        value={formatPct(s.disciplineScore)}
        tone="gold"
        hint={`${s.cleanStreak} clean-trade streak · ${s.totalTrades} trades`}
      />

      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Win rate" value={formatPct(s.winRate)} />
        <StatCard label="Avg R" value={formatR(s.avgR)} tone={(s.avgR ?? 0) >= 0 ? 'win' : 'loss'} />
        <StatCard label="Expectancy" value={formatR(s.expectancy)} />
        <StatCard label="Rule adherence" value={formatPct(s.ruleAdherence)} />
      </div>

      <Card>
        <div className="mb-2 text-xs uppercase tracking-wide text-ink-dim">Equity curve (cumulative R)</div>
        <EquityCurve points={s.equityCurve} />
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label="Rules broken on losses"
          value={formatPct(s.rulesBrokenOnLossesPct)}
          tone="loss"
        />
        <StatCard label="Revenge trades" value={s.revengeTrades} tone={s.revengeTrades ? 'loss' : 'ink'} />
      </div>

      {s.topMistake && (
        <Card className="flex items-center justify-between">
          <span className="text-ink-dim">Most common mistake</span>
          <span className="text-warn">
            {s.topMistake.tag} <span className="num text-ink-dim">×{s.topMistake.count}</span>
          </span>
        </Card>
      )}

      <Breakdown title="By instrument" data={s.byInstrument} />
      <Breakdown title="By setup" data={s.bySetup} />
    </div>
  )
}

function Breakdown({
  title,
  data,
}: {
  title: string
  data: ApiStats['byInstrument']
}) {
  const entries = Object.entries(data)
  if (entries.length === 0) return null
  return (
    <Card className="space-y-2">
      <div className="text-xs uppercase tracking-wide text-ink-dim">{title}</div>
      {entries.map(([key, v]) => (
        <div key={key} className="flex items-center justify-between text-sm">
          <span className="text-ink">{key}</span>
          <span className="num text-ink-dim">
            {v.trades} · {formatPct(v.winRate)} · {formatR(v.avgR)}
          </span>
        </div>
      ))}
    </Card>
  )
}

function EquityCurve({ points }: { points: { t: string; r: number }[] }) {
  if (points.length < 2) {
    return <div className="py-8 text-center text-sm text-ink-faint">Close a few trades to see your curve.</div>
  }
  const w = 320
  const h = 120
  const rs = points.map((p) => p.r)
  const min = Math.min(0, ...rs)
  const max = Math.max(0, ...rs)
  const span = max - min || 1
  const x = (i: number) => (i / (points.length - 1)) * w
  const y = (r: number) => h - ((r - min) / span) * h
  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(p.r).toFixed(1)}`).join(' ')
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
        style={{ strokeDasharray: 1000, strokeDashoffset: 1000, animation: 'cockpit-draw 1.1s ease forwards' }}
      />
      <style>{`@keyframes cockpit-draw { to { stroke-dashoffset: 0; } }`}</style>
    </svg>
  )
}
