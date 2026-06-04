import type { ReactNode } from 'react'

/**
 * Telegram-branded CTA. Always renders as an anchor (the only thing it does is
 * open a t.me / Telegram link). Brand colors deliberately differ from our gold
 * primary so visitors immediately recognize "this opens Telegram."
 */
export function TelegramButton({
  href,
  children,
  size = 'md',
  className,
}: {
  href: string
  children: ReactNode
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const sizes = {
    sm: 'px-4 py-2 text-sm gap-1.5',
    md: 'px-5 py-2.5 text-sm gap-2',
    lg: 'px-7 py-3.5 text-base gap-2.5',
  }[size]
  const iconSize = { sm: 14, md: 16, lg: 20 }[size]

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={[
        'inline-flex items-center justify-center rounded-full font-medium text-white transition',
        'shadow-[0_6px_24px_-8px_rgba(38,165,228,0.55)] motion-safe:hover:-translate-y-0.5 active:scale-[0.98]',
        sizes,
        className ?? '',
      ].join(' ')}
      style={{
        background: 'linear-gradient(135deg, #2AABEE 0%, #229ED9 100%)',
      }}
    >
      <PaperPlane size={iconSize} />
      <span>{children}</span>
    </a>
  )
}

function PaperPlane({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M22 2 11 13" />
      <path d="M22 2 15 22l-4-9-9-4 20-7Z" />
    </svg>
  )
}
