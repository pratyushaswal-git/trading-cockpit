import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type ApiTrade } from '@/lib/api'
import { haptics, getWebApp, bindMainButton } from '@/lib/telegram'
import { toast } from '@/lib/toast'
import { Button, Card, Field, Spinner, Tag } from '@/components/ui'
import { formatRR } from '@/lib/format'
import {
  DEFAULT_CHECKLIST_RULES,
  DEFAULT_INSTRUMENTS,
  Emotion,
  Session,
  SetupTag,
  gatePassed,
  plannedRR,
  type Checklist,
  type CreateTrade,
  type Direction,
} from '@shared/types'

const SETUPS = SetupTag.options
const EMOTIONS = Emotion.options

function autoSession(): Session {
  const h = new Date().getUTCHours()
  if (h >= 0 && h < 7) return 'Asia'
  if (h >= 7 && h < 12) return 'London'
  return 'NY'
}

export function LogPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const settings = useQuery({ queryKey: ['settings'], queryFn: api.getSettings })

  const instruments = settings.data?.instruments?.length
    ? settings.data.instruments
    : [...DEFAULT_INSTRUMENTS]
  const strategies = settings.data?.strategies ?? []

  const [checklist, setChecklist] = useState<Checklist>({})
  const [instrument, setInstrument] = useState(instruments[0])
  const [strategyId, setStrategyId] = useState<string | null>(null)

  // keep the selected instrument valid once the user's list loads
  useEffect(() => {
    if (!instruments.includes(instrument)) setInstrument(instruments[0])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.data?.instruments])

  // A picked strategy supplies its own checklist; otherwise use the default rules.
  const activeStrategy = strategies.find((s) => s.id === strategyId) ?? null
  const rules = activeStrategy
    ? activeStrategy.rules
    : settings.data?.checklistRules?.length
      ? settings.data.checklistRules
      : [...DEFAULT_CHECKLIST_RULES]

  const [direction, setDirection] = useState<Direction>('long')
  const [setup, setSetup] = useState<string[]>([])
  const [timeframe, setTimeframe] = useState('15m')
  const [entry, setEntry] = useState('')
  const [stopLoss, setStopLoss] = useState('')
  const [takeProfit, setTakeProfit] = useState('')
  const [riskPct, setRiskPct] = useState('')
  const [emotion, setEmotion] = useState<string>('Calm')
  const [notes, setNotes] = useState('')
  const [submitAttempted, setSubmitAttempted] = useState(false)

  const errors = {
    entry: !entry ? 'Required' : undefined,
    stopLoss: !stopLoss ? 'Required' : undefined,
    takeProfit: !takeProfit ? 'Required' : undefined,
  }
  const hasErrors = !!(errors.entry || errors.stopLoss || errors.takeProfit)
  const showError = (k: keyof typeof errors) => submitAttempted && !!errors[k]

  const passed = gatePassed(rules.reduce((acc, r) => ({ ...acc, [r]: checklist[r] ?? false }), {}))

  const rr = useMemo(
    () =>
      plannedRR({
        direction,
        entry: Number(entry),
        stopLoss: stopLoss ? Number(stopLoss) : undefined,
        takeProfit: takeProfit ? Number(takeProfit) : undefined,
      }),
    [direction, entry, stopLoss, takeProfit],
  )

  // Optimistic: the trade appears in the list and we navigate instantly,
  // then reconcile against the server (rollback if it rejects).
  type TradesCache = { trades: ApiTrade[]; nextCursor: string | null }
  const create = useMutation({
    mutationFn: (body: CreateTrade) => api.createTrade(body),
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: ['trades'] })
      const previous = qc.getQueriesData<TradesCache>({ queryKey: ['trades'] })
      const optimistic: ApiTrade = {
        id: `temp-${Date.now()}`,
        instrument: body.instrument,
        direction: body.direction,
        setup: body.setup,
        strategy: body.strategy ?? null,
        timeframe: body.timeframe ?? null,
        entry: body.entry,
        stopLoss: body.stopLoss ?? null,
        takeProfit: body.takeProfit ?? null,
        riskPct: body.riskPct ?? null,
        plannedRr: plannedRR({
          direction: body.direction,
          entry: body.entry,
          stopLoss: body.stopLoss,
          takeProfit: body.takeProfit,
        }),
        emotion: body.emotion ?? null,
        session: body.session ?? null,
        checklist: body.checklist,
        gatePassed: gatePassed(body.checklist),
        ruleBreak: !gatePassed(body.checklist),
        status: 'open',
        exitPrice: null,
        realizedR: null,
        notes: body.notes ?? null,
        followedPlan: null,
        mistakeTags: [],
        lesson: null,
        reviewedAt: null,
        openedAt: new Date().toISOString(),
        closedAt: null,
      }
      qc.setQueriesData<TradesCache>({ queryKey: ['trades'] }, (old) =>
        old ? { ...old, trades: [optimistic, ...old.trades] } : old,
      )
      haptics.success()
      navigate('/trades')
      return { previous }
    },
    onError: (_err, _body, ctx) => {
      ctx?.previous?.forEach(([key, data]) => qc.setQueryData(key, data))
      haptics.error()
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['trades'] })
      qc.invalidateQueries({ queryKey: ['stats'] })
    },
  })

  function toggleRule(rule: string) {
    haptics.select()
    setChecklist((c) => ({ ...c, [rule]: !c[rule] }))
  }

  function submit() {
    setSubmitAttempted(true)
    if (hasErrors) {
      haptics.warning()
      toast('Fill entry, stop loss and take profit', 'error')
      return
    }
    const fullChecklist = rules.reduce<Checklist>(
      (acc, r) => ({ ...acc, [r]: checklist[r] ?? false }),
      {},
    )
    create.mutate({
      instrument,
      direction,
      setup: setup as CreateTrade['setup'],
      strategy: activeStrategy?.name,
      timeframe,
      entry: Number(entry),
      stopLoss: stopLoss ? Number(stopLoss) : undefined,
      takeProfit: takeProfit ? Number(takeProfit) : undefined,
      riskPct: riskPct ? Number(riskPct) : settings.data?.maxRiskPct,
      emotion: emotion as CreateTrade['emotion'],
      session: autoSession(),
      checklist: fullChecklist,
      notes: notes || undefined,
    })
  }

  // Telegram MainButton mirrors the submit CTA (native bottom button).
  // Note: keep MainButton enabled even with errors so the user can tap and see
  // the inline validation feedback — otherwise the button just looks broken.
  const inTelegram = !!getWebApp()
  const canSubmit = !create.isPending
  const submitRef = useRef(submit)
  submitRef.current = submit
  useEffect(() => {
    return bindMainButton({
      text: create.isPending ? 'Saving…' : passed ? 'Log Trade' : 'Log anyway as rule-break',
      enabled: canSubmit,
      onClick: () => submitRef.current(),
    })
  }, [passed, canSubmit, create.isPending])

  if (settings.isLoading) return <Spinner label="Loading rules…" />

  return (
    <div className="space-y-5 pb-4">
      <h1 className="font-display text-lg text-ink">Log a Trade</h1>

      {/* Strategy preset picker (only if the user has defined any) */}
      {strategies.length > 0 && (
        <section>
          <div className="mb-1 text-xs uppercase tracking-wide text-ink-dim">Strategy</div>
          <div className="flex flex-wrap gap-2">
            <Tag active={strategyId === null} onClick={() => setStrategyId(null)}>
              Default
            </Tag>
            {strategies.map((s) => (
              <Tag key={s.id} active={strategyId === s.id} onClick={() => setStrategyId(s.id)}>
                {s.name}
              </Tag>
            ))}
          </div>
        </section>
      )}

      {/* Gate */}
      <section className="space-y-2">
        <h2 className="text-xs uppercase tracking-wide text-ink-dim">The Gate</h2>
        {rules.map((rule) => {
          const on = checklist[rule] ?? false
          return (
            <button
              key={rule}
              type="button"
              onClick={() => toggleRule(rule)}
              className={[
                'flex w-full items-start gap-3 rounded-xl border p-3 text-left transition active:scale-[0.99]',
                on ? 'border-gold bg-gold/10' : 'border-border bg-surface',
              ].join(' ')}
            >
              <span
                className={[
                  'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs transition',
                  on ? 'border-gold bg-gold text-bg animate-gate-pulse' : 'border-border text-transparent',
                ].join(' ')}
              >
                ✓
              </span>
              <span className={on ? 'text-ink' : 'text-ink-dim'}>{rule}</span>
            </button>
          )
        })}
        <div className={`text-sm ${passed ? 'text-win' : 'text-warn'}`}>
          {passed ? 'Gate passed — clean setup.' : 'Gate not passed — you can still log as a rule-break.'}
        </div>
      </section>

      {/* Entry form */}
      <section className="space-y-3">
        <h2 className="text-xs uppercase tracking-wide text-ink-dim">Entry</h2>
        <div className="flex flex-wrap gap-2">
          {instruments.map((i) => (
            <Tag key={i} active={instrument === i} onClick={() => setInstrument(i)}>
              {i}
            </Tag>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Tag active={direction === 'long'} onClick={() => setDirection('long')}>
            Long
          </Tag>
          <Tag active={direction === 'short'} onClick={() => setDirection('short')}>
            Short
          </Tag>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Entry"
            inputMode="decimal"
            value={entry}
            onChange={(e) => setEntry(e.target.value)}
            error={showError('entry')}
            hint={showError('entry') ? errors.entry : undefined}
          />
          <Field label="Timeframe" value={timeframe} onChange={(e) => setTimeframe(e.target.value)} />
          <Field
            label="Stop loss"
            inputMode="decimal"
            value={stopLoss}
            onChange={(e) => setStopLoss(e.target.value)}
            error={showError('stopLoss')}
            hint={showError('stopLoss') ? errors.stopLoss : undefined}
          />
          <Field
            label="Take profit"
            inputMode="decimal"
            value={takeProfit}
            onChange={(e) => setTakeProfit(e.target.value)}
            error={showError('takeProfit')}
            hint={showError('takeProfit') ? errors.takeProfit : undefined}
          />
          <Field
            label="Risk %"
            inputMode="decimal"
            placeholder={String(settings.data?.maxRiskPct ?? 1)}
            value={riskPct}
            onChange={(e) => setRiskPct(e.target.value)}
          />
          <Card className="flex flex-col justify-center">
            <div className="text-xs uppercase tracking-wide text-ink-dim">Planned R:R</div>
            <div className="num text-xl text-gold">{formatRR(rr)}</div>
          </Card>
        </div>

        <h2 className="pt-1 text-xs uppercase tracking-wide text-ink-dim">Context</h2>

        <div>
          <div className="mb-1 text-xs uppercase tracking-wide text-ink-dim">Setup</div>
          <div className="flex flex-wrap gap-2">
            {SETUPS.map((s) => (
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
            {EMOTIONS.map((em) => (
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
            className="w-full rounded-xl border border-border bg-surface-2 px-3 py-3 text-ink outline-none placeholder:text-ink-faint focus:border-gold-dim"
          />
        </label>
      </section>

      {/* In Telegram the native MainButton is the CTA; show this only elsewhere */}
      {!inTelegram && (
        <Button
          onClick={submit}
          disabled={!canSubmit}
          variant={passed ? 'primary' : 'danger'}
          className="w-full py-4 text-base"
        >
          {create.isPending ? 'Saving…' : passed ? 'Log Trade' : 'Log anyway as rule-break'}
        </Button>
      )}
    </div>
  )
}
