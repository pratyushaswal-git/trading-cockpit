import { useEffect, useState } from 'react'
import { Button } from '@/components/ui'
import { canShareFiles, shareBlob } from '@/lib/shareCard'
import { toast } from '@/lib/toast'

/**
 * Full-screen overlay that displays a generated PNG blob and offers Share /
 * Download / Close. This is what we use instead of relying on the Web Share API
 * alone — Telegram's WebView often returns `canShare:false` for files, and
 * `<a download>` clicks silently no-op there. By showing the image inline the
 * user can always long-press to save / forward, even when everything else
 * fails. The lifecycle owns the object URL and revokes it on close.
 */
export function SharePreview({ blob, onClose }: { blob: Blob; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  const supportsShare = canShareFiles()

  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [blob])

  // Esc to close (desktop convenience)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function onShare() {
    const ok = await shareBlob(blob)
    if (!ok) toast('Sharing not supported here — try Download or long-press', 'error')
  }

  function onDownload() {
    if (!url) return
    const a = document.createElement('a')
    a.href = url
    a.download = 'cockpit-summary.png'
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share your summary"
      className="fixed inset-0 z-50 flex flex-col bg-bg/95 backdrop-blur-sm"
      style={{ paddingTop: 'var(--safe-top)', paddingBottom: 'var(--safe-bottom)' }}
    >
      <header className="flex items-center justify-between px-4 py-3">
        <h2 className="font-display text-base text-ink">Your summary</h2>
        <button
          onClick={onClose}
          className="rounded-full px-3 py-1 text-sm text-ink-dim hover:text-ink"
          aria-label="Close"
        >
          Close
        </button>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center gap-4 overflow-auto px-4 pb-4">
        {url ? (
          <img
            src={url}
            alt="Cockpit summary"
            className="max-h-[60vh] w-auto max-w-full select-text rounded-xl border border-border shadow-2xl"
            // allow long-press save in Telegram WebView
            style={{ WebkitTouchCallout: 'default', WebkitUserSelect: 'auto' } as React.CSSProperties}
            draggable
          />
        ) : (
          <div className="text-sm text-ink-dim">Rendering…</div>
        )}
        <p className="max-w-xs text-center text-xs text-ink-faint">
          Long-press the image to save or forward it from Telegram.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 px-4 pb-4">
        {supportsShare ? (
          <Button onClick={onShare} className="w-full">
            Share
          </Button>
        ) : (
          <Button variant="ghost" onClick={onDownload} className="w-full">
            Download
          </Button>
        )}
        {supportsShare ? (
          <Button variant="ghost" onClick={onDownload} className="w-full">
            Download
          </Button>
        ) : (
          <Button variant="ghost" onClick={onClose} className="w-full">
            Done
          </Button>
        )}
      </div>
    </div>
  )
}
