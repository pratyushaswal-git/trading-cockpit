/** Static snapshot of the nightly review prompt. */
export function MockReview() {
  return (
    <div className="space-y-3">
      <div className="font-display text-sm text-ink">Nightly review</div>

      <div className="rounded-lg border border-border bg-surface p-2.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-ink">XAUUSD · long</span>
          <span className="num text-loss">-1.00R</span>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-[10px] uppercase tracking-wide text-ink-dim">Did you follow your plan?</div>
        <div className="grid grid-cols-2 gap-1.5">
          <span className="rounded-full border border-border bg-surface-2 px-2.5 py-1 text-center text-[11px] text-ink-dim">
            Yes
          </span>
          <span className="rounded-full border border-loss/50 bg-loss/15 px-2.5 py-1 text-center text-[11px] text-loss">
            No
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-[10px] uppercase tracking-wide text-ink-dim">Mistakes</div>
        <div className="flex flex-wrap gap-1.5">
          {['Moved SL', 'Revenge entry', 'Ignored HTF'].map((t, i) => (
            <span
              key={t}
              className={[
                'rounded-full border px-2 py-0.5 text-[10px]',
                i < 2
                  ? 'border-warn bg-warn/15 text-warn'
                  : 'border-border bg-surface-2 text-ink-dim',
              ].join(' ')}
            >
              {t}
            </span>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-0.5 text-[10px] uppercase tracking-wide text-ink-dim">Lesson</div>
        <div className="rounded-lg border border-border bg-surface-2 px-2 py-1.5 text-[11px] text-ink">
          Don't widen the stop because it "feels close."
        </div>
      </div>
    </div>
  )
}
