import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { haptics } from '@/lib/telegram'
import { Button, Card, Field, Spinner } from '@/components/ui'
import type { Settings } from '@shared/types'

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
        <Field
          label="Timezone"
          value={draft.timezone}
          onChange={(e) => set('timezone', e.target.value)}
        />
        <Field
          label="Nightly review hour (0–23, local)"
          inputMode="numeric"
          value={String(draft.reviewHour)}
          onChange={(e) => set('reviewHour', Math.min(23, Math.max(0, Number(e.target.value) || 0)))}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Weekly day (0=Sun)"
            inputMode="numeric"
            value={String(draft.weeklyDay)}
            onChange={(e) => set('weeklyDay', Math.min(6, Math.max(0, Number(e.target.value) || 0)))}
          />
          <Field
            label="Weekly hour"
            inputMode="numeric"
            value={String(draft.weeklyHour)}
            onChange={(e) => set('weeklyHour', Math.min(23, Math.max(0, Number(e.target.value) || 0)))}
          />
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

      <Card className="space-y-2">
        <div className="text-xs uppercase tracking-wide text-ink-dim">Checklist rules</div>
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
