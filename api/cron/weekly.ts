import { eq, sql } from 'drizzle-orm'
import { Bot, InlineKeyboard } from 'grammy'
import { db } from '../../src/server/db'
import { users } from '../../src/server/schema'
import { computeStats } from '../../src/server/stats'
import { localNow } from '../../src/server/time'
import { recordCronHitAndMaybeAlert } from '../../src/server/cronHealth'

export const config = { runtime: 'edge' }

function env(key: string): string {
  const v = process.env[key]
  if (!v) throw new Error(`${key} is not set`)
  return v
}

const appUrl = (process.env.VITE_APP_URL ?? 'https://cockpit.vercel.app').replace(/\/+$/, '')
const pct = (v: number | null) => (v == null ? '—' : `${Math.round(v * 100)}%`)

/**
 * Hit HOURLY. Fires the weekly summary for each user whose local day+hour match
 * their weekly slot and who hasn't been summarized in the last ~week. Idempotent
 * via last_weekly_ping_on (same pattern as nightly).
 */
export default async function handler(req: Request): Promise<Response> {
  const auth = req.headers.get('Authorization')
  if (auth !== `Bearer ${env('CRON_SECRET')}`) {
    return new Response('unauthorized', { status: 401 })
  }

  const bot = new Bot(env('TELEGRAM_BOT_TOKEN'))
  // Detect if the external scheduler went silent and just recovered. Best-effort.
  await recordCronHitAndMaybeAlert(bot, 'weekly')

  const allUsers = await db.select().from(users)

  let pinged = 0
  for (const u of allUsers) {
    const now = localNow(u.timezone)
    if (now.weekday !== u.weeklyDay || now.hour !== u.weeklyHour) continue
    // skip if already summarized within the last 6 days
    if (u.lastWeeklyPingOn) {
      const daysSince = (Date.parse(now.date) - Date.parse(u.lastWeeklyPingOn)) / 86_400_000
      if (daysSince < 6) continue
    }

    const s = await computeStats(u.id)
    const top = s.topMistake ? `${s.topMistake.tag} (${s.topMistake.count})` : 'none logged'
    const nudge = (s.disciplineScore ?? 1) < 0.7
      ? 'Discipline slipped — tighten the gate this week.'
      : 'Discipline holding. Keep stacking clean trades.'

    const msg = [
      '*Weekly Cockpit summary*',
      `Trades: ${s.totalTrades} · Win rate: ${pct(s.winRate)}`,
      `Discipline: ${pct(s.disciplineScore)} · Rule adherence: ${pct(s.ruleAdherence)}`,
      `Top mistake: ${top}`,
      '',
      nudge,
    ].join('\n')

    const kb = new InlineKeyboard().webApp('Open stats →', `${appUrl}/stats`)
    try {
      await bot.api.sendMessage(u.telegramId, msg, { parse_mode: 'Markdown', reply_markup: kb })
      await db
        .update(users)
        .set({ lastWeeklyPingOn: sql`${now.date}::date` })
        .where(eq(users.id, u.id))
      pinged++
    } catch (err) {
      console.error(`[cron/weekly] failed to ping user ${u.id}:`, err)
    }
  }

  return Response.json({ ok: true, pinged })
}
