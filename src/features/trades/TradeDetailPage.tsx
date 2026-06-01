import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { haptics } from '@/lib/telegram'
import { Button, Card, Field, Spinner } from '@/components/ui'
import { formatPrice, formatR, formatRR } from '@/lib/format'
import type { TradeStatus } from '@shared/types'

const CLOSE_OUTCOMES: TradeStatus[] = ['win', 'loss', 'breakeven']

export function TradeDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()

  const trades = useQuery({ queryKey: ['trades'], queryFn: () => api.listTrades() })
  const trade = trades.data?.trades.find((t) => t.id === id)

  const [exitPrice, setExitPrice] = useState('')
  const [realizedR, setRealizedR] = useState('')

  const update = useMutation({
    mutationFn: (status: TradeStatus) =>
      api.updateTrade(id, {
        status,
        exitPrice: exitPrice ? Number(exitPrice) : undefined,
        realizedR: realizedR ? Number(realizedR) : undefined,
      }),
    onSuccess: () => {
      haptics.success()
      qc.invalidateQueries({ queryKey: ['trades'] })
      qc.invalidateQueries({ queryKey: ['stats'] })
      navigate('/trades')
    },
  })

  const remove = useMutation({
    mutationFn: () => api.deleteTrade(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trades'] })
      navigate('/trades')
    },
  })

  if (trades.isLoading) return <Spinner />
  if (!trade) return <p className="py-12 text-center text-sm text-ink-dim">Trade not found.</p>

  return (
    <div className="space-y-4">
      <h1 className="font-display text-lg text-ink">
        {trade.instrument} <span className="text-ink-dim">· {trade.direction}</span>
      </h1>

      <Card className="grid grid-cols-3 gap-3 text-center">
        <div>
          <div className="text-xs text-ink-dim">Entry</div>
          <div className="num text-ink">{formatPrice(trade.entry)}</div>
        </div>
        <div>
          <div className="text-xs text-ink-dim">Stop</div>
          <div className="num text-ink">{formatPrice(trade.stopLoss)}</div>
        </div>
        <div>
          <div className="text-xs text-ink-dim">Target</div>
          <div className="num text-ink">{formatPrice(trade.takeProfit)}</div>
        </div>
        <div>
          <div className="text-xs text-ink-dim">Planned</div>
          <div className="num text-gold">{formatRR(trade.plannedRr)}</div>
        </div>
        <div>
          <div className="text-xs text-ink-dim">Setup</div>
          <div className="text-ink">{trade.setup.join(', ') || '—'}</div>
        </div>
        <div>
          <div className="text-xs text-ink-dim">Session</div>
          <div className="text-ink">{trade.session ?? '—'}</div>
        </div>
      </Card>

      {trade.status === 'open' ? (
        <section className="space-y-3">
          <h2 className="text-xs uppercase tracking-wide text-ink-dim">Close trade</h2>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Exit price" inputMode="decimal" value={exitPrice} onChange={(e) => setExitPrice(e.target.value)} />
            <Field label="Realized R" inputMode="decimal" value={realizedR} onChange={(e) => setRealizedR(e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {CLOSE_OUTCOMES.map((o) => (
              <Button
                key={o}
                variant={o === 'loss' ? 'danger' : o === 'win' ? 'primary' : 'ghost'}
                onClick={() => update.mutate(o)}
                disabled={update.isPending}
              >
                {o}
              </Button>
            ))}
          </div>
        </section>
      ) : (
        <Card className="flex items-center justify-between">
          <span className="text-ink-dim">Outcome</span>
          <span className={`num ${trade.status === 'win' ? 'text-win' : trade.status === 'loss' ? 'text-loss' : 'text-ink'}`}>
            {trade.status} · {formatR(trade.realizedR)}
          </span>
        </Card>
      )}

      {trade.notes && <Card className="text-sm text-ink-dim">{trade.notes}</Card>}

      <button onClick={() => remove.mutate()} className="w-full py-2 text-sm text-loss/70">
        Delete trade
      </button>
    </div>
  )
}
