/**
 * Minimal line icons (24×24, stroke = currentColor) matching the cockpit
 * aesthetic. No icon-library dependency.
 */
type IconProps = { size?: number; className?: string }

function base(size = 22, className?: string) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true,
  }
}

export function IconToday({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M3 10.5 12 4l9 6.5" />
      <path d="M5 9.5V20h14V9.5" />
      <path d="M9.5 20v-5h5v5" />
    </svg>
  )
}

export function IconTrades({ size, className }: IconProps) {
  // candlesticks: wick + body, twice
  return (
    <svg {...base(size, className)}>
      <path d="M7 4v3M7 15v5" />
      <rect x="5.5" y="7" width="3" height="8" rx="0.5" />
      <path d="M16.5 4v4M16.5 16v4" />
      <rect x="15" y="8" width="3" height="8" rx="0.5" />
    </svg>
  )
}

export function IconReview({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M9 4h6a1 1 0 0 1 1 1v0a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v0a1 1 0 0 1 1-1Z" />
      <path d="M8 5H6a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2" />
      <path d="m9 13 2 2 4-4" />
    </svg>
  )
}

export function IconStats({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  )
}

export function IconSettings({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" />
    </svg>
  )
}
