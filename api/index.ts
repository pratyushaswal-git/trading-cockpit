import { Hono } from 'hono'
import type { MiddlewareHandler } from 'hono'
import { cors } from 'hono/cors'
import { handle } from 'hono/vercel'
import { HTTPException } from 'hono/http-exception'
import { and, desc, eq, lt, sql } from 'drizzle-orm'
import { db } from '../src/server/db'
import { users, trades } from '../src/server/schema'
import type { TradeRow, UserRow } from '../src/server/schema'
import { issueJwt, verifyInitData, verifyJwt } from '../src/server/auth'
import { computeStats } from '../src/server/stats'
import {
  AuthRequestSchema,
  CreateTradeSchema,
  SettingsPatchSchema,
  TradeListQuerySchema,
  UpdateTradeSchema,
  DEFAULT_CHECKLIST_RULES,
  DEFAULT_INSTRUMENTS,
  DEFAULT_MISTAKE_TAGS,
  gatePassed,
  plannedRR,
  type Direction,
} from '../shared/types'

export const config = { runtime: 'edge' }

function env(key: string): string {
  const v = process.env[key]
  if (!v) throw new Error(`${key} is not set`)
  return v
}

// ---------- serializers (numeric columns come back as strings) ----------
const n = (v: string | null) => (v == null ? null : Number(v))

function serializeTrade(t: TradeRow) {
  return {
    id: t.id,
    instrument: t.instrument,
    direction: t.direction,
    setup: t.setup,
    strategy: t.strategy,
    timeframe: t.timeframe,
    entry: n(t.entry),
    stopLoss: n(t.stopLoss),
    takeProfit: n(t.takeProfit),
    riskPct: n(t.riskPct),
    plannedRr: n(t.plannedRr),
    emotion: t.emotion,
    session: t.session,
    checklist: t.checklist,
    gatePassed: t.gatePassed,
    ruleBreak: t.ruleBreak,
    status: t.status,
    exitPrice: n(t.exitPrice),
    realizedR: n(t.realizedR),
    notes: t.notes,
    followedPlan: t.followedPlan,
    mistakeTags: t.mistakeTags,
    lesson: t.lesson,
    reviewedAt: t.reviewedAt?.toISOString() ?? null,
    openedAt: t.openedAt.toISOString(),
    closedAt: t.closedAt?.toISOString() ?? null,
  }
}

function serializeSettings(u: UserRow) {
  return {
    timezone: u.timezone,
    maxRiskPct: Number(u.maxRiskPct),
    reviewHour: u.reviewHour,
    weeklyDay: u.weeklyDay,
    weeklyHour: u.weeklyHour,
    instruments: u.instruments,
    strategies: u.strategies,
    checklistRules: u.checklistRules,
    mistakeTags: u.mistakeTags,
  }
}

// ---------- app ----------
type Vars = { userId: string }
const app = new Hono<{ Variables: Vars }>().basePath('/api')

app.use('*', cors())

// auth: verify initData -> upsert user -> issue JWT
app.post('/auth', async (c) => {
  const body = AuthRequestSchema.parse(await c.req.json())
  let tgUser
  try {
    tgUser = await verifyInitData(body.initData, env('TELEGRAM_BOT_TOKEN'))
  } catch (e) {
    // bad/forged/stale initData is a client auth failure, not a server error
    throw new HTTPException(401, { message: e instanceof Error ? e.message : 'invalid initData' })
  }

  const [row] = await db
    .insert(users)
    .values({
      telegramId: tgUser.id,
      username: tgUser.username ?? null,
      firstName: tgUser.first_name ?? null,
      instruments: [...DEFAULT_INSTRUMENTS],
      checklistRules: [...DEFAULT_CHECKLIST_RULES],
      mistakeTags: [...DEFAULT_MISTAKE_TAGS],
    })
    .onConflictDoUpdate({
      target: users.telegramId,
      set: {
        username: tgUser.username ?? null,
        firstName: tgUser.first_name ?? null,
        updatedAt: new Date(),
      },
    })
    .returning()

  const token = await issueJwt({ uid: row.id, tg: row.telegramId }, env('JWT_SECRET'))
  return c.json({
    token,
    user: {
      id: row.id,
      telegramId: row.telegramId,
      username: row.username,
      firstName: row.firstName,
    },
  })
})

const jwtAuth: MiddlewareHandler<{ Variables: Vars }> = async (c, next) => {
  const header = c.req.header('Authorization')
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return c.json({ error: 'missing token' }, 401)
  try {
    const claims = await verifyJwt(token, env('JWT_SECRET'))
    c.set('userId', claims.uid)
    await next()
  } catch {
    return c.json({ error: 'invalid token' }, 401)
  }
}

// every route below requires a valid JWT -> resolves userId
app.use('/trades/*', jwtAuth)
app.use('/trades', jwtAuth)
app.use('/stats', jwtAuth)
app.use('/settings', jwtAuth)
app.use('/share-summary', jwtAuth)

// list trades (scoped + filtered + cursor-paginated)
app.get('/trades', async (c) => {
  const userId = c.get('userId')
  const q = TradeListQuerySchema.parse(
    Object.fromEntries(new URL(c.req.url).searchParams),
  )

  const conds = [eq(trades.userId, userId)]
  if (q.instrument) conds.push(eq(trades.instrument, q.instrument))
  if (q.outcome) conds.push(eq(trades.status, q.outcome))
  if (q.setup) conds.push(sql`${q.setup} = any(${trades.setup})`)
  if (q.cursor) conds.push(lt(trades.openedAt, new Date(q.cursor)))

  const rows = await db
    .select()
    .from(trades)
    .where(and(...conds))
    .orderBy(desc(trades.openedAt))
    .limit(q.limit + 1)

  const hasMore = rows.length > q.limit
  const page = hasMore ? rows.slice(0, q.limit) : rows
  const nextCursor = hasMore ? page[page.length - 1].openedAt.toISOString() : null
  return c.json({ trades: page.map(serializeTrade), nextCursor })
})

// single trade (scoped to the JWT user)
app.get('/trades/:id', async (c) => {
  const userId = c.get('userId')
  const id = c.req.param('id')
  const [row] = await db
    .select()
    .from(trades)
    .where(and(eq(trades.id, id), eq(trades.userId, userId)))
  if (!row) return c.json({ error: 'not found' }, 404)
  return c.json(serializeTrade(row))
})

// create trade — server re-validates the gate; never trusts the client flag
app.post('/trades', async (c) => {
  const userId = c.get('userId')
  const input = CreateTradeSchema.parse(await c.req.json())

  const passed = gatePassed(input.checklist)
  const rr = plannedRR({
    direction: input.direction as Direction,
    entry: input.entry,
    stopLoss: input.stopLoss,
    takeProfit: input.takeProfit,
  })

  const [row] = await db
    .insert(trades)
    .values({
      userId,
      instrument: input.instrument,
      direction: input.direction,
      setup: input.setup,
      strategy: input.strategy ?? null,
      timeframe: input.timeframe ?? null,
      entry: String(input.entry),
      stopLoss: input.stopLoss != null ? String(input.stopLoss) : null,
      takeProfit: input.takeProfit != null ? String(input.takeProfit) : null,
      riskPct: input.riskPct != null ? String(input.riskPct) : null,
      plannedRr: rr != null ? String(rr) : null,
      emotion: input.emotion ?? null,
      session: input.session ?? null,
      checklist: input.checklist,
      gatePassed: passed,
      ruleBreak: !passed,
      notes: input.notes ?? null,
    })
    .returning()

  return c.json(serializeTrade(row), 201)
})

// update outcome / review fields (scoped)
app.patch('/trades/:id', async (c) => {
  const userId = c.get('userId')
  const id = c.req.param('id')
  const input = UpdateTradeSchema.parse(await c.req.json())

  // fetch current row first so we can re-derive planned R:R from merged plan fields
  const [current] = await db
    .select()
    .from(trades)
    .where(and(eq(trades.id, id), eq(trades.userId, userId)))
  if (!current) return c.json({ error: 'not found' }, 404)

  const num = (v: string | null) => (v == null ? null : Number(v))
  const numStr = (v: number | null | undefined) => (v != null ? String(v) : null)

  const set: Partial<TradeRow> = {}
  // outcome / review
  if (input.status !== undefined) {
    set.status = input.status
    if (input.status !== 'open') set.closedAt = current.closedAt ?? new Date()
  }
  if (input.exitPrice !== undefined) set.exitPrice = numStr(input.exitPrice)
  if (input.realizedR !== undefined) set.realizedR = numStr(input.realizedR)
  if (input.followedPlan !== undefined) set.followedPlan = input.followedPlan
  if (input.mistakeTags !== undefined) set.mistakeTags = input.mistakeTags
  if (input.lesson !== undefined) set.lesson = input.lesson
  if (input.notes !== undefined) set.notes = input.notes
  if (input.followedPlan !== undefined || input.lesson !== undefined || input.mistakeTags !== undefined) {
    set.reviewedAt = new Date()
  }
  // editable plan / context
  if (input.instrument !== undefined) set.instrument = input.instrument
  if (input.direction !== undefined) set.direction = input.direction
  if (input.setup !== undefined) set.setup = input.setup
  if (input.strategy !== undefined) set.strategy = input.strategy
  if (input.timeframe !== undefined) set.timeframe = input.timeframe
  if (input.entry !== undefined) set.entry = String(input.entry)
  if (input.stopLoss !== undefined) set.stopLoss = numStr(input.stopLoss)
  if (input.takeProfit !== undefined) set.takeProfit = numStr(input.takeProfit)
  if (input.riskPct !== undefined) set.riskPct = numStr(input.riskPct)
  if (input.emotion !== undefined) set.emotion = input.emotion
  if (input.session !== undefined) set.session = input.session

  // recompute planned R:R if any plan input changed, using merged values
  const planTouched =
    input.direction !== undefined ||
    input.entry !== undefined ||
    input.stopLoss !== undefined ||
    input.takeProfit !== undefined
  if (planTouched) {
    const rr = plannedRR({
      direction: (input.direction ?? current.direction) as Direction,
      entry: input.entry ?? Number(current.entry),
      stopLoss: input.stopLoss !== undefined ? input.stopLoss : num(current.stopLoss),
      takeProfit: input.takeProfit !== undefined ? input.takeProfit : num(current.takeProfit),
    })
    set.plannedRr = rr != null ? String(rr) : null
  }

  const [row] = await db
    .update(trades)
    .set(set)
    .where(and(eq(trades.id, id), eq(trades.userId, userId)))
    .returning()

  return c.json(serializeTrade(row))
})

app.delete('/trades/:id', async (c) => {
  const userId = c.get('userId')
  const id = c.req.param('id')
  const [row] = await db
    .delete(trades)
    .where(and(eq(trades.id, id), eq(trades.userId, userId)))
    .returning({ id: trades.id })
  if (!row) return c.json({ error: 'not found' }, 404)
  return c.json({ ok: true })
})

/**
 * Send the rendered summary PNG to the user's chat with the bot. The client
 * POSTs raw image bytes (`Content-Type: image/png`); we forward them to
 * Telegram's `sendPhoto` using their multipart endpoint. This is the
 * canonical "share from Mini App" pattern — the user gets the image inside
 * Telegram, where they can forward / save-to-gallery via native UI. Beats
 * `<a download>` in Telegram WebView (silently no-ops) and Web Share API
 * (often unsupported there).
 */
app.post('/share-summary', async (c) => {
  const userId = c.get('userId')
  const [u] = await db
    .select({ telegramId: users.telegramId })
    .from(users)
    .where(eq(users.id, userId))
  if (!u) return c.json({ error: 'not found' }, 404)

  const bytes = await c.req.arrayBuffer()
  if (bytes.byteLength === 0) return c.json({ error: 'empty image' }, 400)
  if (bytes.byteLength > 5 * 1024 * 1024) return c.json({ error: 'image too large' }, 413)

  const botUsername = process.env.TELEGRAM_BOT_USERNAME ?? 'cockpit_bot'
  const caption = `Track your trades with discipline → https://t.me/${botUsername}`

  const form = new FormData()
  form.append('chat_id', String(u.telegramId))
  form.append(
    'photo',
    new Blob([bytes], { type: 'image/png' }),
    'cockpit-summary.png',
  )
  form.append('caption', caption)

  const tgRes = await fetch(
    `https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}/sendPhoto`,
    { method: 'POST', body: form },
  )
  if (!tgRes.ok) {
    const text = await tgRes.text().catch(() => '')
    console.error('[share-summary] telegram api failed', tgRes.status, text)
    return c.json({ error: 'telegram api failed' }, 502)
  }
  return c.json({ ok: true })
})

// stats (scoped)
app.get('/stats', async (c) => {
  const userId = c.get('userId')
  return c.json(await computeStats(userId))
})

// settings get/patch (scoped)
app.get('/settings', async (c) => {
  const userId = c.get('userId')
  const [row] = await db.select().from(users).where(eq(users.id, userId))
  if (!row) return c.json({ error: 'not found' }, 404)
  return c.json(serializeSettings(row))
})

app.patch('/settings', async (c) => {
  const userId = c.get('userId')
  const input = SettingsPatchSchema.parse(await c.req.json())
  const set: Partial<UserRow> = { updatedAt: new Date() }
  if (input.timezone !== undefined) set.timezone = input.timezone
  if (input.maxRiskPct !== undefined) set.maxRiskPct = String(input.maxRiskPct)
  if (input.reviewHour !== undefined) set.reviewHour = input.reviewHour
  if (input.weeklyDay !== undefined) set.weeklyDay = input.weeklyDay
  if (input.weeklyHour !== undefined) set.weeklyHour = input.weeklyHour
  if (input.instruments !== undefined) set.instruments = input.instruments
  if (input.strategies !== undefined) set.strategies = input.strategies
  if (input.checklistRules !== undefined) set.checklistRules = input.checklistRules
  if (input.mistakeTags !== undefined) set.mistakeTags = input.mistakeTags

  const [row] = await db.update(users).set(set).where(eq(users.id, userId)).returning()
  return c.json(serializeSettings(row))
})

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return c.json({ error: err.message }, err.status)
  }
  if (err.name === 'ZodError') {
    return c.json({ error: 'invalid request', issues: (err as unknown as { issues: unknown }).issues }, 400)
  }
  console.error('[api] error:', err)
  return c.json({ error: 'internal error' }, 500)
})

export default handle(app)
