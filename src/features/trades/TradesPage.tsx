import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Spinner, Tag } from '@/components/ui'
import { formatPrice, formatR } from '@/lib/format'
import type { ApiTrade } from '@/lib/api'

const OUTCOMES = ['open', 'win', 'loss', 'breakeven'] as const

export function TradesPage() {
  const [outcome, setOutcome] = useState<string | undefined>()
  const trades = useQuery({
    queryKey: ['trades', { outcome }],
    queryFn: () => api.listTrades({ outcome }),
  })

  return (
    <div className="space-y-4">
      <h1 className="font-display text-lg text-ink">Trades</h1>

      <div className="flex flex-wrap gap-2">
        <Tag active={!outcome} onClick={() => setOutcome(undefined)}>
          All
        </Tag>
        {OUTCOMES.map((o) => (
          <Tag key={o} active={outcome === o} onClick={() => setOutcome(o)}>
            {o}
          </Tag>
        ))}
      </div>

      {trades.isLoading ? (
        <Spinner />
      ) : trades.data?.trades.length ? (
        <div className="space-y-2">
          {trades.data.trades.map((t) => (
            <TradeRow key={t.id} trade={t} />
          ))}
        </div>
      ) : (
        <p className="py-12 text-center text-sm text-ink-dim">No trades yet.</p>
      )}
    </div>
  )
}

function TradeRow({ trade: t }: { trade: ApiTrade }) {
  const tone =
    t.status === 'win' ? 'border-l-win' : t.status === 'loss' ? 'border-l-loss' : 'border-l-ink-faint'
  return (
    <Link to={`/trades/${t.id}`}>
      <div className={`flex items-center justify-between rounded-xl border border-border border-l-2 ${tone} bg-surface p-3`}>
        <div>
          <div className="text-ink">
            {t.instrument} <span className="text-ink-dim">· {t.direction}</span>
            {t.ruleBreak && <span className="ml-2 text-xs text-warn">rule-break</span>}
          </div>
          <div className="num text-xs text-ink-faint">@ {formatPrice(t.entry)}</div>
        </div>
        <div className="text-right">
          <div className={`num ${t.status === 'win' ? 'text-win' : t.status === 'loss' ? 'text-loss' : 'text-ink-dim'}`}>
            {t.status === 'open' ? 'OPEN' : formatR(t.realizedR)}
          </div>
          {t.status !== 'open' && !t.reviewedAt && (
            <div className="text-xs text-warn">unreviewed</div>
          )}
        </div>
      </div>
    </Link>
  )
}
