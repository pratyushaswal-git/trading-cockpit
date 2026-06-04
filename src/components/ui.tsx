import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react'

function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ')
}

export function Button({
  variant = 'primary',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) {
  const base =
    'inline-flex items-center justify-center rounded-xl px-4 py-3 font-medium transition active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100'
  const variants = {
    primary: 'bg-gold text-bg hover:brightness-105',
    ghost: 'border border-border bg-surface-2 text-ink hover:border-gold-dim',
    danger: 'border border-loss/40 bg-surface-2 text-loss',
  }
  return <button className={cx(base, variants[variant], className)} {...props} />
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('rounded-2xl border border-border bg-surface p-4', className)}>{children}</div>
  )
}

export function StatCard({
  label,
  value,
  hint,
  tone = 'ink',
}: {
  label: string
  value: ReactNode
  hint?: string
  tone?: 'ink' | 'win' | 'loss' | 'gold'
}) {
  const toneClass = {
    ink: 'text-ink',
    win: 'text-win',
    loss: 'text-loss',
    gold: 'text-gold',
  }[tone]
  return (
    <Card>
      <div className="text-xs uppercase tracking-wide text-ink-dim">{label}</div>
      <div className={cx('num mt-1 text-2xl font-semibold', toneClass)}>{value}</div>
      {hint && <div className="mt-1 text-xs text-ink-faint">{hint}</div>}
    </Card>
  )
}

export function Tag({
  children,
  active,
  onClick,
  tone = 'default',
}: {
  children: ReactNode
  active?: boolean
  onClick?: () => void
  tone?: 'default' | 'warn'
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'rounded-full border px-3 py-1.5 text-sm transition',
        active
          ? tone === 'warn'
            ? 'border-warn bg-warn/15 text-warn'
            : 'border-gold bg-gold/15 text-gold'
          : 'border-border bg-surface-2 text-ink-dim',
      )}
    >
      {children}
    </button>
  )
}

export function Field({
  label,
  hint,
  error,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs uppercase tracking-wide text-ink-dim">{label}</span>
      <input
        aria-invalid={error || undefined}
        className={cx(
          'num w-full rounded-xl border bg-surface-2 px-3 py-3 text-ink outline-none placeholder:text-ink-faint',
          error ? 'border-loss focus:border-loss' : 'border-border focus:border-gold-dim',
          className,
        )}
        {...props}
      />
      {hint && (
        <span className={cx('mt-1 block text-xs', error ? 'text-loss' : 'text-ink-faint')}>{hint}</span>
      )}
    </label>
  )
}

export function Select({
  label,
  children,
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs uppercase tracking-wide text-ink-dim">{label}</span>
      <select
        className={cx(
          'w-full appearance-none rounded-xl border border-border bg-surface-2 px-3 py-3 text-ink outline-none focus:border-gold-dim',
          className,
        )}
        {...props}
      >
        {children}
      </select>
    </label>
  )
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-dim">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-gold" />
      {label && <span className="text-sm">{label}</span>}
    </div>
  )
}
