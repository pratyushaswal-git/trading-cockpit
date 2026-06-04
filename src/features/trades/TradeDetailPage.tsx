import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { haptics, confirmDialog } from '@/lib/telegram'
import { toast } from '@/lib/toast'
import { Button, Card, Field, Spinner, Tag } from '@/components/ui'
import { formatPrice, formatR, formatRR } from '@/lib/format'
import {
  Emotion,
  SetupTag,
  realizedRFromExit,
  type Direction,
  type TradeStatus,
  type UpdateTrade,
} from '@shared/types'
import type { ApiTrade } from '@/lib/api'

const CLOSE_OUTCOMES: TradeStatus[] = ['win', 'loss', 'breakeven']

export function TradeDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()

  // Single-trade fetch (scoped server-side). Seed from any list cache so the
  // detail screen feels instant when opened from /trades.
  const tradeQuery = useQuery({
    queryKey: ['trade', id],
    queryFn: () => api.getTrade(id),
    enabled: !!id,
    initialData: () => {
      const lists = qc.getQueriesData<{ trades: ApiTrade[]; nextCursor: string | null }>({
        queryKey: ['trades'],
      })
      for (const [, data] of lists) {
        const hit = data?.trades.find((t) => t.id === id)
        if (hit) return hit
      }
      return undefined
    },
  })
  const trade = tradeQuery.data

  const [exitPrice, setExitPrice] = useState('')
  const [realizedR, setRealizedR] = useState('')
  const [editing, setEditing] = useState(false)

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
      qc.invalidateQueries({ queryKey: ['trade', id] })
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
      qc.removeQueries({ queryKey: ['trade', id] })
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

  if (tradeQuery.isLoading) return <Spinner />
  if (!trade) return <p className="py-12 text-center text-sm text-ink-dim">Trade not found.</p>

  const isOpen = trade.status === 'open'

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <h1 className="font-display text-lg text-ink">
          {trade.instrument} <span className="text-ink-dim">· {trade.direction}</span>
          {trade.strategy && <span className="ml-2 text-sm text-gold">{trade.strategy}</span>}
        </h1>
        <button onClick={() => setEditing((e) => !e)} className="shrink-0 py-1 text-sm text-gold">
          {editing ? 'Cancel' : 'Edit'}
        </button>
      </div>

      {editing ? (
        <TradeEditForm trade={trade} onDone={() => setEditing(false)} />
      ) : (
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
            <div className="text-xs text-ink-dim">Emotion</div>
            <div className="text-ink">{trade.emotion ?? '—'}</div>
          </div>
        </Card>
      )}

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

/** Edit a trade's plan/context after logging (fix mistakes). Recomputes R:R server-side. */
function TradeEditForm({ trade, onDone }: { trade: ApiTrade; onDone: () => void }) {
  const qc = useQueryClient()
  const [instrument, setInstrument] = useState(trade.instrument)
  const [direction, setDirection] = useState<Direction>(trade.direction)
  const [entry, setEntry] = useState(trade.entry != null ? String(trade.entry) : '')
  const [stopLoss, setStopLoss] = useState(trade.stopLoss != null ? String(trade.stopLoss) : '')
  const [takeProfit, setTakeProfit] = useState(trade.takeProfit != null ? String(trade.takeProfit) : '')
  const [riskPct, setRiskPct] = useState(trade.riskPct != null ? String(trade.riskPct) : '')
  const [timeframe, setTimeframe] = useState(trade.timeframe ?? '')
  const [setup, setSetup] = useState<string[]>(trade.setup)
  const [emotion, setEmotion] = useState<string>(trade.emotion ?? '')
  const [notes, setNotes] = useState(trade.notes ?? '')

  const save = useMutation({
    mutationFn: () => {
      const body: UpdateTrade = {
        instrument,
        direction,
        setup: setup as UpdateTrade['setup'],
        timeframe: timeframe || null,
        entry: Number(entry),
        stopLoss: stopLoss ? Number(stopLoss) : null,
        takeProfit: takeProfit ? Number(takeProfit) : null,
        riskPct: riskPct ? Number(riskPct) : null,
        emotion: emotion || null,
        notes,
      }
      return api.updateTrade(trade.id, body)
    },
    onSuccess: () => {
      haptics.success()
      qc.invalidateQueries({ queryKey: ['trades'] })
      qc.invalidateQueries({ queryKey: ['trade', trade.id] })
      qc.invalidateQueries({ queryKey: ['stats'] })
      toast('Trade updated', 'success')
      onDone()
    },
    onError: (e) => {
      haptics.error()
      toast(e instanceof Error ? e.message : 'Could not update trade', 'error')
    },
  })

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-surface p-4">
      <div className="grid grid-cols-2 gap-2">
        <Tag active={direction === 'long'} onClick={() => setDirection('long')}>
          Long
        </Tag>
        <Tag active={direction === 'short'} onClick={() => setDirection('short')}>
          Short
        </Tag>
      </div>
      <Field label="Instrument" value={instrument} onChange={(e) => setInstrument(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Entry" inputMode="decimal" value={entry} onChange={(e) => setEntry(e.target.value)} />
        <Field label="Timeframe" value={timeframe} onChange={(e) => setTimeframe(e.target.value)} />
        <Field label="Stop loss" inputMode="decimal" value={stopLoss} onChange={(e) => setStopLoss(e.target.value)} />
        <Field label="Take profit" inputMode="decimal" value={takeProfit} onChange={(e) => setTakeProfit(e.target.value)} />
        <Field label="Risk %" inputMode="decimal" value={riskPct} onChange={(e) => setRiskPct(e.target.value)} />
      </div>
      <div>
        <div className="mb-1 text-xs uppercase tracking-wide text-ink-dim">Setup</div>
        <div className="flex flex-wrap gap-2">
          {SetupTag.options.map((s) => (
            <Tag
              key={s}
              active={setup.includes(s)}
              onClick={() =>
                setSetup((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]))
              }
            >
              {s}
            </Tag>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-1 text-xs uppercase tracking-wide text-ink-dim">Emotion</div>
        <div className="flex flex-wrap gap-2">
          {Emotion.options.map((em) => (
            <Tag
              key={em}
              active={emotion === em}
              tone={em === 'FOMO' || em === 'Revenge' ? 'warn' : 'default'}
              onClick={() => setEmotion(em)}
            >
              {em}
            </Tag>
          ))}
        </div>
      </div>
      <label className="block">
        <span className="mb-1 block text-xs uppercase tracking-wide text-ink-dim">Notes</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="w-full rounded-xl border border-border bg-surface-2 px-3 py-3 text-ink outline-none focus:border-gold-dim"
        />
      </label>
      <Button className="w-full" disabled={save.isPending || !entry} onClick={() => save.mutate()}>
        {save.isPending ? 'Saving…' : 'Save changes'}
      </Button>
    </section>
  )
}
