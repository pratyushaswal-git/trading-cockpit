import type { ReactNode } from 'react'

/**
 * CSS-only device frame for mock app screens on the landing page. Width clamps
 * so it never overflows a small viewport; inner content is the existing
 * component tree rendered at its natural width.
 */
export function PhoneFrame({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={[
        'mx-auto w-full',
        'max-w-[280px] rounded-[2.25rem] border border-border bg-bg',
        'p-3 shadow-[0_30px_60px_-30px_rgba(232,180,84,0.25),0_0_0_1px_rgba(232,180,84,0.08)_inset]',
        className ?? '',
      ].join(' ')}
    >
      {/* notch */}
      <div className="mx-auto mb-2 h-1 w-12 rounded-full bg-border" />
      <div className="overflow-hidden rounded-[1.5rem] bg-bg">
        <div className="max-h-[480px] overflow-hidden p-3">{children}</div>
      </div>
    </div>
  )
}
