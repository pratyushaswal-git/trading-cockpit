/** Mono, sign-aware formatters for prices / R / %. */

export function formatPrice(v: number | null | undefined, digits = 2): string {
  if (v == null || !Number.isFinite(v)) return '—'
  return v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function formatR(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—'
  const sign = v > 0 ? '+' : ''
  return `${sign}${v.toFixed(2)}R`
}

export function formatPct(v: number | null | undefined, alreadyPct = false): string {
  if (v == null || !Number.isFinite(v)) return '—'
  const pct = alreadyPct ? v : v * 100
  return `${pct.toFixed(0)}%`
}

export function formatRR(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—'
  return `${v.toFixed(2)}:1`
}
