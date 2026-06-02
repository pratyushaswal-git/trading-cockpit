import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { haptics } from '@/lib/telegram'
import { toast } from '@/lib/toast'
import { Button, Card, Field, Select, Spinner } from '@/components/ui'
import type { Settings, Strategy } from '@shared/types'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const HOURS = Array.from({ length: 24 }, (_, h) => h)
const COMMON_TZS = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
  'UTC',
]
const hourLabel = (h: number) => `${String(h).padStart(2, '0')}:00`

export function SettingsPage() {
  const qc = useQueryClient()
  const settings = useQuery({ queryKey: ['settings'], queryFn: api.getSettings })
  const [draft, setDraft] = useState<Settings | null>(null)

  useEffect(() => {
    if (settings.data) setDraft(settings.data)
  }, [settings.data])

  const save = useMutation({
    mutationFn: (patch: Settings) => api.patchSettings(patch),
    onSuccess: () => {
      haptics.success()
      qc.invalidateQueries({ queryKey: ['settings'] })
      toast('Settings saved', 'success')
    },
    onError: (e) => {
      haptics.error()
      toast(e instanceof Error ? e.message : 'Could not save settings', 'error')
    },
  })

  if (settings.isLoading || !draft) return <Spinner label="Loading settings…" />

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setDraft((d) => (d ? { ...d, [key]: value } : d))

  return (
    <div className="space-y-4">
      <h1 className="font-display text-lg text-ink">Settings</h1>

      <Card className="space-y-3">
        <Field
          label="Max risk %"
          inputMode="decimal"
          value={String(draft.maxRiskPct)}
          onChange={(e) => set('maxRiskPct', Number(e.target.value) || 0)}
        />
        <Select
          label="Timezone"
          value={draft.timezone}
          onChange={(e) => set('timezone', e.target.value)}
        >
          {/* keep the user's current tz selectable even if it's not in the common list */}
          {!COMMON_TZS.includes(draft.timezone) && (
            <option value={draft.timezone}>{draft.timezone}</option>
          )}
          {COMMON_TZS.map((tz) => (
            <option key={tz} value={tz}>
              {tz}
            </option>
          ))}
        </Select>
        <Select
          label="Nightly review time (local)"
          value={String(draft.reviewHour)}
          onChange={(e) => set('reviewHour', Number(e.target.value))}
        >
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {hourLabel(h)}
            </option>
          ))}
        </Select>
        <div className="grid grid-cols-2 gap-3">
          <Select
            label="Weekly summary day"
            value={String(draft.weeklyDay)}
            onChange={(e) => set('weeklyDay', Number(e.target.value))}
          >
            {DAYS.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </Select>
          <Select
            label="Weekly time"
            value={String(draft.weeklyHour)}
            onChange={(e) => set('weeklyHour', Number(e.target.value))}
          >
            {HOURS.map((h) => (
              <option key={h} value={h}>
                {hourLabel(h)}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      <Card className="space-y-2">
        <div className="text-xs uppercase tracking-wide text-ink-dim">Instruments</div>
        <ListEditor
          items={draft.instruments}
          onChange={(items) => set('instruments', items)}
          placeholder="Add an instrument (e.g. EURUSD)…"
        />
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs uppercase tracking-wide text-ink-dim">Strategy presets</div>
          <button
            className="text-sm text-gold"
            onClick={() =>
              set('strategies', [
                ...draft.strategies,
                { id: crypto.randomUUID(), name: 'New strategy', rules: [] },
              ])
            }
          >
            + Add
          </button>
        </div>
        {draft.strategies.length === 0 && (
          <p className="text-sm text-ink-faint">
            No presets. Add one to pick a tailored checklist when logging.
          </p>
        )}
        {draft.strategies.map((s, i) => (
          <StrategyEditor
            key={s.id}
            strategy={s}
            onChange={(next) =>
              set('strategies', draft.strategies.map((x, j) => (j === i ? next : x)))
            }
            onRemove={() => set('strategies', draft.strategies.filter((_, j) => j !== i))}
          />
        ))}
      </Card>

      <Card className="space-y-2">
        <div className="text-xs uppercase tracking-wide text-ink-dim">Default checklist rules</div>
        <ListEditor
          items={draft.checklistRules}
          onChange={(items) => set('checklistRules', items)}
          placeholder="Add a rule…"
        />
      </Card>

      <Card className="space-y-2">
        <div className="text-xs uppercase tracking-wide text-ink-dim">Mistake tags</div>
        <ListEditor
          items={draft.mistakeTags}
          onChange={(items) => set('mistakeTags', items)}
          placeholder="Add a tag…"
        />
      </Card>

      <Button className="w-full" disabled={save.isPending} onClick={() => save.mutate(draft)}>
        {save.isPending ? 'Saving…' : 'Save settings'}
      </Button>
    </div>
  )
}

function StrategyEditor({
  strategy,
  onChange,
  onRemove,
}: {
  strategy: Strategy
  onChange: (s: Strategy) => void
  onRemove: () => void
}) {
  return (
    <div className="space-y-2 rounded-xl border border-border bg-surface-2 p-3">
      <div className="flex gap-2">
        <input
          value={strategy.name}
          onChange={(e) => onChange({ ...strategy, name: e.target.value })}
          placeholder="Strategy name"
          className="flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-gold-dim"
        />
        <button onClick={onRemove} className="px-2 text-ink-faint hover:text-loss">
          ✕
        </button>
      </div>
      <ListEditor
        items={strategy.rules}
        onChange={(rules) => onChange({ ...strategy, rules })}
        placeholder="Add a rule for this strategy…"
      />
    </div>
  )
}

function ListEditor({
  items,
  onChange,
  placeholder,
}: {
  items: string[]
  onChange: (items: string[]) => void
  placeholder: string
}) {
  const [value, setValue] = useState('')
  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={i} className="flex items-center justify-between rounded-lg border border-border bg-surface-2 px-3 py-2">
          <span className="text-sm text-ink">{item}</span>
          <button
            className="text-ink-faint hover:text-loss"
            onClick={() => onChange(items.filter((_, j) => j !== i))}
          >
            ✕
          </button>
        </div>
      ))}
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          className="flex-1 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-gold-dim"
        />
        <Button
          variant="ghost"
          onClick={() => {
            const v = value.trim()
            if (v) {
              onChange([...items, v])
              setValue('')
            }
          }}
        >
          Add
        </Button>
      </div>
    </div>
  )
}
