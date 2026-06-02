import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { haptics } from '@/lib/telegram'
import { Button, Spinner, Tag } from '@/components/ui'
import { formatPrice, formatR } from '@/lib/format'
import type { ApiTrade } from '@/lib/api'
import { DEFAULT_INSTRUMENTS, SetupTag, type TradeStatus } from '@shared/types'

const OUTCOMES = ['open', 'win', 'loss', 'breakeven'] as const
const SETUPS = SetupTag.options
const PAGE = 50

type TradesCache = { trades: ApiTrade[]; nextCursor: string | null }

export function TradesPage() {
  const [outcome, setOutcome] = useState<string>()
  const [instrument, setInstrument] = useState<string>()
  const [setup, setSetup] = useState<string>()
  const [limit, setLimit] = useState(PAGE)

  const settings = useQuery({ queryKey: ['settings'], queryFn: api.getSettings })
  const instruments = settings.data?.instruments?.length
    ? settings.data.instruments
    : [...DEFAULT_INSTRUMENTS]

  const trades = useQuery({
    queryKey: ['trades', { outcome, instrument, setup, limit }],
    queryFn: () =>
      api.listTrades({ outcome, instrument, setup, limit: String(limit) }),
  })

  const rows = trades.data?.trades ?? []
  const hasMore = trades.data?.nextCursor != null

  return (
    <div className="space-y-4">
      <h1 className="font-display text-lg text-ink">Trades</h1>

      {/* Filters */}
      <div className="space-y-2">
        <FilterRow>
          <Tag active={!outcome} onClick={() => setOutcome(undefined)}>
            All
          </Tag>
          {OUTCOMES.map((o) => (
            <Tag key={o} active={outcome === o} onClick={() => setOutcome(o)}>
              {o}
            </Tag>
          ))}
        </FilterRow>
        <FilterRow>
          <Tag active={!instrument} onClick={() => setInstrument(undefined)}>
            All
          </Tag>
          {instruments.map((i) => (
            <Tag key={i} active={instrument === i} onClick={() => setInstrument(i)}>
              {i}
            </Tag>
          ))}
        </FilterRow>
        <FilterRow>
          <Tag active={!setup} onClick={() => setSetup(undefined)}>
            Any setup
          </Tag>
          {SETUPS.map((s) => (
            <Tag key={s} active={setup === s} onClick={() => setSetup(s)}>
              {s}
            </Tag>
          ))}
        </FilterRow>
      </div>

      {trades.isLoading ? (
        <Spinner />
      ) : rows.length ? (
        <>
          <div className="space-y-2">
            {rows.map((t) => (
              <TradeRow key={t.id} trade={t} />
            ))}
          </div>
          {hasMore && (
            <Button variant="ghost" className="w-full" onClick={() => setLimit((l) => l + PAGE)}>
              {trades.isFetching ? 'Loading…' : 'Load more'}
            </Button>
          )}
        </>
      ) : (
        <p className="py-12 text-center text-sm text-ink-dim">No trades match these filters.</p>
      )}
    </div>
  )
}

function FilterRow({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>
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
        old && Array.isArray(old.trades)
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
          <div className="num text-xs text-ink-faint">
            @ {formatPrice(t.entry)}
            {t.setup.length > 0 && <span className="ml-2">· {t.setup.join('/')}</span>}
          </div>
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
