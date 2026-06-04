import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Reticle } from '@/components/Reticle'
import { IconSettings } from '@/components/icons'
import { Button, Card, Spinner, StatCard } from '@/components/ui'
import { formatPct, formatR } from '@/lib/format'

export function TodayPage() {
  const stats = useQuery({ queryKey: ['stats'], queryFn: api.stats })
  const trades = useQuery({ queryKey: ['trades'], queryFn: () => api.listTrades() })

  if (stats.isLoading || trades.isLoading) return <Spinner label="Loading today…" />

  const allTrades = trades.data?.trades ?? []
  const open = allTrades.filter((t) => t.status === 'open')
  const unreviewed = allTrades.filter((t) => t.status !== 'open' && !t.reviewedAt)
  const totalTrades = stats.data?.totalTrades ?? 0
  const isFirstRun = totalTrades === 0
  const isCaughtUp = !isFirstRun && open.length === 0 && unreviewed.length === 0

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-2 pt-1">
        <Reticle size={24} />
        <h1 className="font-display text-lg tracking-tight text-ink">Today</h1>
        <Link to="/settings" aria-label="Settings" className="ml-auto p-1 text-ink-dim hover:text-ink">
          <IconSettings size={22} />
        </Link>
      </header>

      {isFirstRun && (
        <Card className="space-y-1 border-gold-dim/40">
          <div className="font-display text-ink">Welcome to Cockpit 👋</div>
          <p className="text-sm text-ink-dim">
            Gate every trade behind your checklist, log it in seconds, and review it nightly. Log
            your first trade to start building your discipline score.
          </p>
        </Card>
      )}

      {isCaughtUp && (
        <Link to="/log" className="block">
          <Card className="flex items-center gap-3 border-gold-dim/30">
            <Reticle size={28} />
            <div className="flex-1">
              <div className="font-display text-ink">All caught up.</div>
              <p className="text-sm text-ink-dim">
                Log your next setup when the gate is green.
              </p>
            </div>
            <span className="text-gold">→</span>
          </Card>
        </Link>
      )}

      <StatCard
        label="Discipline score"
        value={formatPct(stats.data?.disciplineScore)}
        tone="gold"
        hint={`${stats.data?.cleanStreak ?? 0} clean-trade streak`}
      />

      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Open trades" value={open.length} />
        <StatCard label="To review" value={unreviewed.length} tone={unreviewed.length ? 'loss' : 'ink'} />
      </div>

      <Link to="/log" className="block">
        <Button className="w-full py-4 text-base">Log a Trade</Button>
      </Link>

      {unreviewed.length > 0 && (
        <Link to="/review" className="block">
          <Card className="flex items-center justify-between">
            <span className="text-sm text-ink">
              {unreviewed.length} trade{unreviewed.length === 1 ? '' : 's'} waiting to review
            </span>
            <span className="text-gold">→</span>
          </Card>
        </Link>
      )}

      {open.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs uppercase tracking-wide text-ink-dim">Open</h2>
          {open.map((t) => (
            <Link key={t.id} to={`/trades/${t.id}`}>
              <Card className="flex items-center justify-between">
                <span className="text-ink">
                  {t.instrument} <span className="text-ink-dim">· {t.direction}</span>
                </span>
                <span className="num text-ink-dim">{formatR(t.plannedRr)} plan</span>
              </Card>
            </Link>
          ))}
        </section>
      )}
    </div>
  )
}
