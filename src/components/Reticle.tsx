/**
 * Cockpit brand mark — a minimal gold crosshair / reticle (cockpit + sniper
 * precision). No wordmark, per brand preference. Inherits color via `stroke`,
 * defaulting to the gold token.
 */
export function Reticle({
  size = 28,
  className,
  title = 'Cockpit',
}: {
  size?: number
  className?: string
  title?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      className={className}
      role="img"
      aria-label={title}
      style={{ color: 'var(--gold)' }}
    >
      <title>{title}</title>
      {/* outer ring */}
      <circle cx="24" cy="24" r="17" strokeWidth="2" opacity="0.9" />
      {/* inner ring */}
      <circle cx="24" cy="24" r="7" strokeWidth="2" />
      {/* crosshair ticks (gap around the inner ring) */}
      <path d="M24 1 V13 M24 35 V47 M1 24 H13 M35 24 H47" strokeWidth="2" strokeLinecap="round" />
      {/* center dot */}
      <circle cx="24" cy="24" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  )
}
