import { DEFAULT_CHECKLIST_RULES } from '@shared/types'

/** Static snapshot of the Gate checklist UI — 3 of 5 rules ticked. */
export function MockGate() {
  const ticks = [true, true, true, false, false]
  return (
    <div className="space-y-2">
      <div className="font-display text-sm text-ink">The Gate</div>
      {DEFAULT_CHECKLIST_RULES.map((rule, i) => {
        const on = ticks[i]
        return (
          <div
            key={rule}
            className={[
              'flex items-start gap-2 rounded-lg border p-2 text-left',
              on ? 'border-gold bg-gold/10' : 'border-border bg-surface',
            ].join(' ')}
          >
            <span
              className={[
                'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px]',
                on ? 'border-gold bg-gold text-bg' : 'border-border text-transparent',
              ].join(' ')}
            >
              ✓
            </span>
            <span className={['text-[11px] leading-snug', on ? 'text-ink' : 'text-ink-dim'].join(' ')}>
              {rule}
            </span>
          </div>
        )
      })}
      <div className="pt-1 text-xs text-warn">Gate not passed — finish the checklist.</div>
    </div>
  )
}
