import {
  pgTable,
  uuid,
  bigint,
  text,
  numeric,
  smallint,
  jsonb,
  boolean,
  timestamp,
  date,
  index,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import type { Checklist, Strategy } from '@shared/types'

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  telegramId: bigint('telegram_id', { mode: 'number' }).unique().notNull(),
  username: text('username'),
  firstName: text('first_name'),
  timezone: text('timezone').notNull().default('Asia/Kolkata'),
  maxRiskPct: numeric('max_risk_pct').notNull().default('1'),
  reviewHour: smallint('review_hour').notNull().default(21),
  weeklyDay: smallint('weekly_day').notNull().default(0),
  weeklyHour: smallint('weekly_hour').notNull().default(20),
  instruments: jsonb('instruments').$type<string[]>().notNull().default(sql`'["XAUUSD","BTCUSD"]'::jsonb`),
  strategies: jsonb('strategies').$type<Strategy[]>().notNull().default(sql`'[]'::jsonb`),
  checklistRules: jsonb('checklist_rules').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  mistakeTags: jsonb('mistake_tags').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  lastNightlyPingOn: date('last_nightly_ping_on'),
  lastWeeklyPingOn: date('last_weekly_ping_on'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const trades = pgTable(
  'trades',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    instrument: text('instrument').notNull(),
    direction: text('direction').notNull(), // 'long' | 'short'
    setup: text('setup').array().notNull().default(sql`'{}'::text[]`), // BOS / CHoCH / OB
    timeframe: text('timeframe'),
    strategy: text('strategy'), // optional name of the strategy preset used
    entry: numeric('entry').notNull(),
    stopLoss: numeric('stop_loss'),
    takeProfit: numeric('take_profit'),
    riskPct: numeric('risk_pct'),
    plannedRr: numeric('planned_rr'),
    emotion: text('emotion'),
    session: text('session'), // Asia / London / NY
    checklist: jsonb('checklist').$type<Checklist>().notNull().default(sql`'{}'::jsonb`),
    gatePassed: boolean('gate_passed').notNull().default(false),
    ruleBreak: boolean('rule_break').notNull().default(false),
    status: text('status').notNull().default('open'), // open / win / loss / breakeven
    exitPrice: numeric('exit_price'),
    realizedR: numeric('realized_r'),
    screenshotUrl: text('screenshot_url'),
    notes: text('notes'),
    // review fields
    followedPlan: boolean('followed_plan'),
    mistakeTags: text('mistake_tags').array().default(sql`'{}'::text[]`),
    lesson: text('lesson'),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    openedAt: timestamp('opened_at', { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userOpenedIdx: index('trades_user_opened_idx').on(t.userId, t.openedAt.desc()),
    userUnreviewedIdx: index('trades_user_unreviewed_idx')
      .on(t.userId)
      .where(sql`${t.reviewedAt} is null and ${t.status} <> 'open'`),
  }),
)

/**
 * Singleton row keyed by `key='cron'` — tracks the last time any cron endpoint
 * ran and the last time we DM'd users about a silence event. Used to detect
 * "the external scheduler went dark and just came back" (see api/cron/*).
 */
export const systemHealth = pgTable('system_health', {
  key: text('key').primaryKey(),
  lastCronAt: timestamp('last_cron_at', { withTimezone: true }),
  lastSilenceAlertAt: timestamp('last_silence_alert_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export type UserRow = typeof users.$inferSelect
export type NewUserRow = typeof users.$inferInsert
export type TradeRow = typeof trades.$inferSelect
export type NewTradeRow = typeof trades.$inferInsert
export type SystemHealthRow = typeof systemHealth.$inferSelect
