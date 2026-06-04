import { eq } from 'drizzle-orm'
import type { Bot } from 'grammy'
import { db } from './db'
import { systemHealth, users } from './schema'

const SILENCE_THRESHOLD_MS = 90 * 60 * 1000 // 90 minutes
const ALERT_DEDUP_MS = 6 * 60 * 60 * 1000 // 6 hours

/**
 * Called on entry to every cron endpoint. If the previous cron hit was more
 * than 90 minutes ago (the schedule went dark and just resumed) and we haven't
 * already alerted recently, DM every user about the gap. Always records `now`
 * as the latest cron hit so the next invocation has a fresh baseline.
 *
 * Designed to be best-effort: any failure (DB or bot) is logged and swallowed
 * so the actual nightly/weekly ping logic never gets blocked by health code.
 */
export async function recordCronHitAndMaybeAlert(bot: Bot, source: 'nightly' | 'weekly'): Promise<void> {
  const now = new Date()
  let prev: { lastCronAt: Date | null; lastSilenceAlertAt: Date | null } | null = null
  try {
    // Ensure the singleton row exists, then read its previous values.
    await db
      .insert(systemHealth)
      .values({ key: 'cron' })
      .onConflictDoNothing({ target: systemHealth.key })

    const [row] = await db.select().from(systemHealth).where(eq(systemHealth.key, 'cron'))
    prev = row
      ? { lastCronAt: row.lastCronAt, lastSilenceAlertAt: row.lastSilenceAlertAt }
      : { lastCronAt: null, lastSilenceAlertAt: null }
  } catch (err) {
    console.error('[cronHealth] read failed:', err)
  }

  // Update the last-hit timestamp first so the next cron sees current state
  // even if the alert path below fails.
  try {
    await db
      .update(systemHealth)
      .set({ lastCronAt: now, updatedAt: now })
      .where(eq(systemHealth.key, 'cron'))
  } catch (err) {
    console.error('[cronHealth] write failed:', err)
  }

  if (!prev?.lastCronAt) return // first ever run — nothing to compare against

  const gapMs = now.getTime() - prev.lastCronAt.getTime()
  if (gapMs <= SILENCE_THRESHOLD_MS) return // schedule healthy

  const alertedRecently =
    prev.lastSilenceAlertAt != null &&
    now.getTime() - prev.lastSilenceAlertAt.getTime() < ALERT_DEDUP_MS
  if (alertedRecently) return

  const gapMinutes = Math.round(gapMs / 60_000)
  const msg = `⚠️ Cockpit scheduler was silent for ${gapMinutes} min (resumed now via /${source}). Check the GitHub Actions ping job.`

  try {
    const allUsers = await db.select({ telegramId: users.telegramId }).from(users)
    for (const u of allUsers) {
      try {
        await bot.api.sendMessage(u.telegramId, msg)
      } catch (err) {
        console.error(`[cronHealth] DM failed for ${u.telegramId}:`, err)
      }
    }
    await db
      .update(systemHealth)
      .set({ lastSilenceAlertAt: now, updatedAt: now })
      .where(eq(systemHealth.key, 'cron'))
  } catch (err) {
    console.error('[cronHealth] alert dispatch failed:', err)
  }
}
