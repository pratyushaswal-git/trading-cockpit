import { and, count, eq, isNull, ne, sql } from 'drizzle-orm'
import { Bot, InlineKeyboard } from 'grammy'
import { db } from '../../src/server/db'
import { users, trades } from '../../src/server/schema'
import { localNow } from '../../src/server/time'
import { recordCronHitAndMaybeAlert } from '../../src/server/cronHealth'

export const config = { runtime: 'edge' }

function env(key: string): string {
  const v = process.env[key]
  if (!v) throw new Error(`${key} is not set`)
  return v
}

const appUrl = (process.env.VITE_APP_URL ?? 'https://cockpit.vercel.app').replace(/\/+$/, '')

/**
 * Hit HOURLY by the external scheduler. For each user whose local hour ==
 * review_hour, who has unreviewed closed trades, and who hasn't been pinged
 * today (local), send the nightly review nudge. Setting last_nightly_ping_on
 * = today makes this idempotent against retries / overlapping hourly hits.
 */
export default async function handler(req: Request): Promise<Response> {
  const auth = req.headers.get('Authorization')
  if (auth !== `Bearer ${env('CRON_SECRET')}`) {
    return new Response('unauthorized', { status: 401 })
  }

  const bot = new Bot(env('TELEGRAM_BOT_TOKEN'))
  // Detect if the external scheduler went silent and just recovered. Best-effort:
  // never blocks the nightly ping logic.
  await recordCronHitAndMaybeAlert(bot, 'nightly')

  const allUsers = await db.select().from(users)

  let pinged = 0
  for (const u of allUsers) {
    const now = localNow(u.timezone)
    if (now.hour !== u.reviewHour) continue
    if (u.lastNightlyPingOn === now.date) continue // already pinged today (idempotent)

    const [{ value: unreviewed }] = await db
      .select({ value: count() })
      .from(trades)
      .where(and(eq(trades.userId, u.id), isNull(trades.reviewedAt), ne(trades.status, 'open')))

    if (unreviewed === 0) continue

    const kb = new InlineKeyboard().webApp('Open Cockpit →', `${appUrl}/review`)
    try {
      await bot.api.sendMessage(
        u.telegramId,
        `You have ${unreviewed} trade${unreviewed === 1 ? '' : 's'} to review tonight.`,
        { reply_markup: kb },
      )
      await db
        .update(users)
        .set({ lastNightlyPingOn: sql`${now.date}::date` })
        .where(eq(users.id, u.id))
      pinged++
    } catch (err) {
      console.error(`[cron/nightly] failed to ping user ${u.id}:`, err)
    }
  }

  return Response.json({ ok: true, pinged })
}
