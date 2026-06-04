import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Button, Card, Spinner, StatCard, Tag } from '@/components/ui'
import { formatPct, formatR } from '@/lib/format'
import { renderCard } from '@/lib/shareCard'
import { toast } from '@/lib/toast'
import { haptics } from '@/lib/telegram'
import type { ApiStats, GroupStat } from '@/lib/api'

type Range = 'week' | 'month' | 'all'
const RANGES: { key: Range; label: string }[] = [
  { key: 'week', label: '7D' },
  { key: 'month', label: '30D' },
  { key: 'all', label: 'All' },
]

const formatRatio = (v: number | null) => (v == null ? '—' : `${v.toFixed(2)}×`)

export function StatsPage() {
  const stats = useQuery({ queryKey: ['stats'], queryFn: api.stats })
  const [range, setRange] = useState<Range>('all')
  const [sharing, setSharing] = useState(false)
  // Pre-rendered PNG of the summary card, so tapping Share only pays the
  // network round-trip — not the canvas render. Re-renders whenever the
  // underlying stats payload changes.
  const [cardBlob, setCardBlob] = useState<Blob | null>(null)

  useEffect(() => {
    if (!stats.data || stats.data.totalTrades === 0) return
    let cancelled = false
    renderCard(stats.data)
      .then((blob) => {
        if (!cancelled) setCardBlob(blob)
      })
      .catch((err) => console.error('[stats] pre-render failed:', err))
    return () => {
      cancelled = true
    }
  }, [stats.data])

  if (stats.isLoading || !stats.data) return <Spinner label="Crunching stats…" />
  const s = stats.data

  if (s.totalTrades === 0) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-lg text-ink">Stats</h1>
        <Card className="space-y-1 text-center">
          <div className="font-display text-ink">No stats yet</div>
          <p className="text-sm text-ink-dim">
            Log and close a few trades — your discipline score, win rate, expectancy and equity
            curve will build up here.
          </p>
        </Card>
      </div>
    )
  }

  /**
   * Render (or reuse the pre-rendered blob), POST to /api/share-summary, the
   * bot DMs the image to the user. From their Cockpit chat they get
   * Telegram's native Forward / Save-to-gallery — the only paths that
   * actually work inside Telegram's WebView.
   */
  async function onShare() {
    if (sharing) return
    setSharing(true)
    haptics.impact('light')
    try {
      const blob = cardBlob ?? (await renderCard(s))
      await api.shareSummary(blob)
      haptics.success()
      toast('Sent to your Cockpit chat ✓', 'success')
    } catch (err) {
      console.error('[stats] share failed:', err)
      haptics.error()
      toast('Could not send summary. Try again.', 'error')
    } finally {
      setSharing(false)
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-lg text-ink">Stats</h1>

      <StatCard
        label="Discipline score"
        value={formatPct(s.disciplineScore)}
        tone="gold"
        hint={`${s.cleanStreak} clean-trade streak · ${s.totalTrades} trades`}
      />

      <Button onClick={onShare} disabled={sharing} className="w-full py-4 text-base">
        {sharing ? 'Sending…' : 'Share to Telegram'}
      </Button>

      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Win rate" value={formatPct(s.winRate)} />
        <StatCard label="Avg R" value={formatR(s.avgR)} tone={(s.avgR ?? 0) >= 0 ? 'win' : 'loss'} />
        <StatCard label="Expectancy" value={formatR(s.expectancy)} />
        <StatCard
          label="Profit factor"
          value={formatRatio(s.profitFactor)}
          tone={(s.profitFactor ?? 0) >= 1 ? 'win' : 'loss'}
        />
      </div>

      <Card>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs uppercase tracking-wide text-ink-dim">Equity curve (R)</span>
          <div className="flex gap-1.5">
            {RANGES.map((r) => (
              <Tag key={r.key} active={range === r.key} onClick={() => setRange(r.key)}>
                {r.label}
              </Tag>
            ))}
          </div>
        </div>
        <EquityCurve points={windowCurve(s.equityCurve, range)} />
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Avg win" value={formatR(s.avgWin)} tone="win" />
        <StatCard label="Avg loss" value={formatR(s.avgLoss)} tone="loss" />
        <StatCard label="Largest win" value={formatR(s.largestWin)} tone="win" />
        <StatCard label="Largest loss" value={formatR(s.largestLoss)} tone="loss" />
      </div>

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

      <Breakdown title="By strategy" data={s.byStrategy} />
      <Breakdown title="By instrument" data={s.byInstrument} />
      <Breakdown title="By setup" data={s.bySetup} />
    </div>
  )
}

/** Slice the all-time cumulative-R curve to a recent window, rebased to 0 at the window start. */
function windowCurve(points: ApiStats['equityCurve'], range: Range): ApiStats['equityCurve'] {
  if (range === 'all' || points.length === 0) return points
  const days = range === 'week' ? 7 : 30
  const cutoff = Date.now() - days * 86_400_000
  const firstIdx = points.findIndex((p) => Date.parse(p.t) >= cutoff)
  if (firstIdx === -1) return []
  const baseline = firstIdx > 0 ? points[firstIdx - 1].r : 0
  return points.slice(firstIdx).map((p) => ({ t: p.t, r: p.r - baseline }))
}

function Breakdown({ title, data }: { title: string; data: Record<string, GroupStat> }) {
  // sort by trade count desc so the most-traded groups lead
  const entries = Object.entries(data).sort((a, b) => b[1].trades - a[1].trades)
  if (entries.length === 0) return null
  return (
    <Card className="space-y-2">
      <div className="text-xs uppercase tracking-wide text-ink-dim">{title}</div>
      {entries.map(([key, v]) => (
        <div key={key} className="flex items-center justify-between text-sm">
          <span className="text-ink">{key}</span>
          <span className="num text-ink-dim">
            {v.trades} · {formatPct(v.winRate)} ·{' '}
            <span className={v.totalR >= 0 ? 'text-win' : 'text-loss'}>{formatR(v.totalR)}</span>
          </span>
        </div>
      ))}
    </Card>
  )
}

function EquityCurve({ points }: { points: { t: string; r: number }[] }) {
  if (points.length < 2) {
    return <div className="py-8 text-center text-sm text-ink-faint">Not enough closed trades in this range.</div>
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
  const last = points[points.length - 1].r

  return (
    <>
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
      <div className="mt-1 text-right num text-sm">
        <span className="text-ink-dim">net </span>
        <span className={last >= 0 ? 'text-win' : 'text-loss'}>{formatR(last)}</span>
      </div>
    </>
  )
}
