import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { haptics } from '@/lib/telegram'
import { Spinner, Tag } from '@/components/ui'
import { formatPrice, formatR } from '@/lib/format'
import type { ApiTrade } from '@/lib/api'
import type { TradeStatus } from '@shared/types'

const OUTCOMES = ['open', 'win', 'loss', 'breakeven'] as const

type TradesCache = { trades: ApiTrade[]; nextCursor: string | null }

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
  const qc = useQueryClient()

  // Quick-mark outcome from the list (status only — refine exit/R later in detail).
  const mark = useMutation({
    mutationFn: (status: TradeStatus) => api.updateTrade(t.id, { status }),
    onMutate: async (status) => {
      await qc.cancelQueries({ queryKey: ['trades'] })
      const previous = qc.getQueriesData<TradesCache>({ queryKey: ['trades'] })
      qc.setQueriesData<TradesCache>({ queryKey: ['trades'] }, (old) =>
        old
          ? {
              ...old,
              trades: old.trades.map((x) =>
                x.id === t.id ? { ...x, status, closedAt: new Date().toISOString() } : x,
              ),
            }
          : old,
      )
      haptics.success()
      return { previous }
    },
    onError: (_e, _v, ctx) => {
      ctx?.previous?.forEach(([key, data]) => qc.setQueryData(key, data))
      haptics.error()
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['trades'] })
      qc.invalidateQueries({ queryKey: ['stats'] })
    },
  })

  function quickMark(e: React.MouseEvent, status: TradeStatus) {
    e.preventDefault()
    e.stopPropagation()
    mark.mutate(status)
  }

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

        {t.status === 'open' ? (
          <div className="flex items-center gap-2">
            <button
              onClick={(e) => quickMark(e, 'win')}
              disabled={mark.isPending}
              className="rounded-lg border border-win/40 px-2.5 py-1 text-xs font-medium text-win active:scale-95 disabled:opacity-40"
            >
              Win
            </button>
            <button
              onClick={(e) => quickMark(e, 'loss')}
              disabled={mark.isPending}
              className="rounded-lg border border-loss/40 px-2.5 py-1 text-xs font-medium text-loss active:scale-95 disabled:opacity-40"
            >
              Loss
            </button>
          </div>
        ) : (
          <div className="text-right">
            <div className={`num ${t.status === 'win' ? 'text-win' : t.status === 'loss' ? 'text-loss' : 'text-ink-dim'}`}>
              {formatR(t.realizedR)}
            </div>
            {!t.reviewedAt && <div className="text-xs text-warn">unreviewed</div>}
          </div>
        )}
      </div>
    </Link>
  )
}
