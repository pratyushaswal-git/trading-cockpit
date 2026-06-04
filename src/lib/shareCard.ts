import type { ApiStats } from '@/lib/api'
import { formatPct, formatR } from '@/lib/format'

const BG = '#0a0c10'
const GOLD = '#e8b454'
const INK = '#e8ecf2'
const INK_DIM = '#8a93a3'
const WIN = '#2dd4a7'
const LOSS = '#ff5d5d'
const BORDER = '#232a35'

function reticle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.strokeStyle = GOLD
  ctx.lineWidth = r * 0.11
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2)
  ctx.stroke()
  const gap = r * 0.55
  const tick = r * 0.45
  ctx.beginPath()
  ctx.moveTo(cx, cy - gap - tick)
  ctx.lineTo(cx, cy - gap)
  ctx.moveTo(cx, cy + gap)
  ctx.lineTo(cx, cy + gap + tick)
  ctx.moveTo(cx - gap - tick, cy)
  ctx.lineTo(cx - gap, cy)
  ctx.moveTo(cx + gap, cy)
  ctx.lineTo(cx + gap + tick, cy)
  ctx.stroke()
  ctx.fillStyle = GOLD
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.1, 0, Math.PI * 2)
  ctx.fill()
}

export async function renderCard(s: ApiStats): Promise<Blob> {
  const W = 1080
  const H = 1350
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  // Make sure brand fonts are ready so the canvas uses them. Cap the wait at
  // 1.2s — `document.fonts.ready` can hang for 10+ seconds on slow networks
  // while Bricolage Grotesque (variable, ~150 KB) downloads, which was the
  // real cause of the perceived "Share takes forever" bug. We explicitly
  // request the specific size+weight combos we draw with so the browser knows
  // what to load.
  await Promise.race([
    Promise.all([
      document.fonts.load('700 64px "Bricolage Grotesque"'),
      document.fonts.load('700 220px "JetBrains Mono"'),
      document.fonts.load('700 84px "JetBrains Mono"'),
      document.fonts.load('500 34px "Instrument Sans"'),
      document.fonts.load('600 30px "Instrument Sans"'),
      document.fonts.load('600 36px "Instrument Sans"'),
    ]).catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 1200)),
  ])

  // background + glow
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W / 2, 120, 50, W / 2, 120, 760)
  glow.addColorStop(0, 'rgba(232,180,84,0.20)')
  glow.addColorStop(1, 'rgba(232,180,84,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  // header
  reticle(ctx, 110, 130, 54)
  ctx.fillStyle = INK
  ctx.font = '700 64px "Bricolage Grotesque", system-ui, sans-serif'
  ctx.textBaseline = 'middle'
  ctx.fillText('Cockpit', 200, 118)
  ctx.fillStyle = INK_DIM
  ctx.font = '500 34px "Instrument Sans", system-ui, sans-serif'
  ctx.fillText('Trading discipline', 202, 168)

  // headline: discipline score
  ctx.fillStyle = INK_DIM
  ctx.font = '600 36px "Instrument Sans", system-ui, sans-serif'
  ctx.fillText('DISCIPLINE SCORE', 90, 320)
  ctx.fillStyle = GOLD
  ctx.font = '700 220px "JetBrains Mono", monospace'
  ctx.fillText(formatPct(s.disciplineScore), 84, 470)
  ctx.fillStyle = INK_DIM
  ctx.font = '500 34px "Instrument Sans", system-ui, sans-serif'
  ctx.fillText(`${s.cleanStreak} clean-trade streak · ${s.totalTrades} trades`, 90, 610)

  // stat grid (2 cols x 2 rows)
  const cells: { label: string; value: string; tone?: string }[] = [
    { label: 'Win rate', value: formatPct(s.winRate) },
    {
      label: 'Avg R',
      value: formatR(s.avgR),
      tone: (s.avgR ?? 0) >= 0 ? WIN : LOSS,
    },
    { label: 'Expectancy', value: formatR(s.expectancy) },
    {
      label: 'Profit factor',
      value: s.profitFactor == null ? '—' : `${s.profitFactor.toFixed(2)}×`,
      tone: (s.profitFactor ?? 0) >= 1 ? WIN : LOSS,
    },
  ]
  const gx = 90
  const gy = 720
  const cw = (W - 180 - 30) / 2
  const ch = 200
  cells.forEach((cell, i) => {
    const x = gx + (i % 2) * (cw + 30)
    const y = gy + Math.floor(i / 2) * (ch + 30)
    ctx.fillStyle = '#12161d'
    roundRect(ctx, x, y, cw, ch, 28)
    ctx.fill()
    ctx.strokeStyle = BORDER
    ctx.lineWidth = 2
    roundRect(ctx, x, y, cw, ch, 28)
    ctx.stroke()
    ctx.fillStyle = INK_DIM
    ctx.font = '600 30px "Instrument Sans", system-ui, sans-serif'
    ctx.fillText(cell.label.toUpperCase(), x + 36, y + 56)
    ctx.fillStyle = cell.tone ?? INK
    ctx.font = '700 84px "JetBrains Mono", monospace'
    ctx.fillText(cell.value, x + 34, y + 132)
  })

  // top mistake
  if (s.topMistake) {
    ctx.fillStyle = INK_DIM
    ctx.font = '500 34px "Instrument Sans", system-ui, sans-serif'
    ctx.fillText(`Most common mistake: ${s.topMistake.tag} (${s.topMistake.count})`, 90, 1230)
  }

  return await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b as Blob), 'image/png'),
  )
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/**
 * Download the rendered PNG. Reliable in regular browsers; in Telegram's
 * iOS WebView the `<a download>` attribute is silently ignored, which is why
 * the primary Stats "Share" action goes through the bot DM endpoint instead.
 */
export function downloadCardBlob(blob: Blob, filename = 'cockpit-summary.png'): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Revoke a tick later so the click has a chance to land first.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
