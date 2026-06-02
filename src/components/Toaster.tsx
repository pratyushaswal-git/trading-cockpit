import { useToasts } from '@/lib/toast'

export function Toaster() {
  const toasts = useToasts()
  if (toasts.length === 0) return null
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-50 mx-auto flex max-w-md flex-col items-center gap-2 px-4"
      style={{ top: 'calc(var(--safe-top) + 12px)' }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={[
            'animate-page pointer-events-auto w-full rounded-xl border px-4 py-2.5 text-sm shadow-lg backdrop-blur',
            t.type === 'error'
              ? 'border-loss/50 bg-loss/15 text-loss'
              : t.type === 'success'
                ? 'border-win/50 bg-win/15 text-win'
                : 'border-border bg-surface-2 text-ink',
          ].join(' ')}
        >
          {t.msg}
        </div>
      ))}
    </div>
  )
}
