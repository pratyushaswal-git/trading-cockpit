import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { haptics, confirmDialog } from '@/lib/telegram'
import { toast } from '@/lib/toast'
import { Button, Card, Field, Spinner } from '@/components/ui'
import { formatPrice, formatR, formatRR } from '@/lib/format'
import { realizedRFromExit, type Direction, type TradeStatus } from '@shared/types'

const CLOSE_OUTCOMES: TradeStatus[] = ['win', 'loss', 'breakeven']

export function TradeDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()

  const trades = useQuery({ queryKey: ['trades'], queryFn: () => api.listTrades() })
  const trade = trades.data?.trades.find((t) => t.id === id)

  const [exitPrice, setExitPrice] = useState('')
  const [realizedR, setRealizedR] = useState('')

  // Prefill the close form from the trade (so closed trades stay editable).
  useEffect(() => {
    if (!trade) return
    setExitPrice(trade.exitPrice != null ? String(trade.exitPrice) : '')
    setRealizedR(trade.realizedR != null ? String(trade.realizedR) : '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trade?.id])

  // Auto-compute realized R from the exit price (same risk basis as the plan).
  function onExitChange(v: string) {
    setExitPrice(v)
    if (!trade || v === '') return
    const r = realizedRFromExit({
      direction: trade.direction as Direction,
      entry: trade.entry ?? 0,
      stopLoss: trade.stopLoss,
      exit: Number(v),
    })
    if (r != null) setRealizedR(r.toFixed(2))
  }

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
    onError: (e) => {
      haptics.error()
      toast(e instanceof Error ? e.message : 'Could not save outcome', 'error')
    },
  })

  const remove = useMutation({
    mutationFn: () => api.deleteTrade(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trades'] })
      qc.invalidateQueries({ queryKey: ['stats'] })
      toast('Trade deleted', 'success')
      navigate('/trades')
    },
    onError: (e) => {
      haptics.error()
      toast(e instanceof Error ? e.message : 'Could not delete trade', 'error')
    },
  })

  async function confirmDelete() {
    if (await confirmDialog('Delete this trade? This cannot be undone.')) remove.mutate()
  }

  if (trades.isLoading) return <Spinner />
  if (!trade) return <p className="py-12 text-center text-sm text-ink-dim">Trade not found.</p>

  const isOpen = trade.status === 'open'

  return (
    <div className="space-y-4">
      <h1 className="font-display text-lg text-ink">
        {trade.instrument} <span className="text-ink-dim">· {trade.direction}</span>
        {trade.strategy && <span className="ml-2 text-sm text-gold">{trade.strategy}</span>}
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

      <section className="space-y-3">
        <h2 className="text-xs uppercase tracking-wide text-ink-dim">
          {isOpen ? 'Close trade' : 'Update outcome'}
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Exit price"
            inputMode="decimal"
            value={exitPrice}
            onChange={(e) => onExitChange(e.target.value)}
          />
          <Field
            label="Realized R"
            inputMode="decimal"
            hint={trade.stopLoss != null ? 'auto from exit' : undefined}
            value={realizedR}
            onChange={(e) => setRealizedR(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {CLOSE_OUTCOMES.map((o) => (
            <Button
              key={o}
              variant={o === 'loss' ? 'danger' : o === 'win' ? 'primary' : 'ghost'}
              className={!isOpen && trade.status === o ? 'ring-1 ring-gold' : undefined}
              onClick={() => update.mutate(o)}
              disabled={update.isPending}
            >
              {o}
            </Button>
          ))}
        </div>
        {!isOpen && (
          <p className="num text-center text-sm">
            <span className="text-ink-dim">current: </span>
            <span className={trade.status === 'win' ? 'text-win' : trade.status === 'loss' ? 'text-loss' : 'text-ink'}>
              {trade.status} · {formatR(trade.realizedR)}
            </span>
          </p>
        )}
      </section>

      {trade.notes && <Card className="text-sm text-ink-dim">{trade.notes}</Card>}

      <button onClick={confirmDelete} disabled={remove.isPending} className="w-full py-2 text-sm text-loss/70">
        Delete trade
      </button>
    </div>
  )
}
