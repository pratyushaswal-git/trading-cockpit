/** Static snapshot of the Log form — instrument tags, long/short, mono numerics, live R:R. */
export function MockLog() {
  return (
    <div className="space-y-3">
      <div className="font-display text-sm text-ink">Log a Trade</div>

      <div className="flex flex-wrap gap-1.5">
        {['XAUUSD', 'BTCUSD'].map((i, idx) => (
          <span
            key={i}
            className={[
              'rounded-full border px-2.5 py-1 text-[11px]',
              idx === 0 ? 'border-gold bg-gold/15 text-gold' : 'border-border bg-surface-2 text-ink-dim',
            ].join(' ')}
          >
            {i}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {[
          { l: 'Long', active: true },
          { l: 'Short', active: false },
        ].map((o) => (
          <span
            key={o.l}
            className={[
              'rounded-full border px-2.5 py-1 text-center text-[11px]',
              o.active ? 'border-gold bg-gold/15 text-gold' : 'border-border bg-surface-2 text-ink-dim',
            ].join(' ')}
          >
            {o.l}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <MockField label="Entry" value="2384.50" />
        <MockField label="Stop" value="2378.20" />
        <MockField label="Target" value="2402.80" />
        <div className="rounded-lg border border-border bg-surface p-2">
          <div className="text-[9px] uppercase tracking-wide text-ink-dim">Planned R:R</div>
          <div className="num text-base text-gold">2.91:1</div>
        </div>
      </div>
    </div>
  )
}

function MockField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="mb-0.5 text-[9px] uppercase tracking-wide text-ink-dim">{label}</div>
      <div className="num rounded-lg border border-border bg-surface-2 px-2 py-1.5 text-xs text-ink">
        {value}
      </div>
    </div>
  )
}
