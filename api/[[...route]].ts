import { Hono } from 'hono'
import type { MiddlewareHandler } from 'hono'
import { cors } from 'hono/cors'
import { handle } from 'hono/vercel'
import { HTTPException } from 'hono/http-exception'
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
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
  DEFAULT_MISTAKE_TAGS,
  gatePassed,
  plannedRR,
  type Direction,
} from '../shared/types'

// Node.js runtime (not edge): @vercel/blob's server-side handleUpload pulls in
// Node core modules (undici/stream/crypto) that the Edge runtime doesn't provide.
// Neon HTTP driver, jose, hono and crypto.subtle all work on Node 20+.
export const config = { runtime: 'nodejs' }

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
    screenshotUrl: t.screenshotUrl,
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

// Screenshot upload: the browser uploads directly to Vercel Blob via
// @vercel/blob/client; this route mints the short-lived client token.
// upload() can't send an Authorization header, so the JWT is carried in
// clientPayload and verified here before any token is issued.
app.post('/blob/upload', async (c) => {
  const body = (await c.req.json()) as HandleUploadBody
  try {
    const json = await handleUpload({
      body,
      request: c.req.raw,
      onBeforeGenerateToken: async (_pathname, clientPayload) => {
        if (!clientPayload) throw new HTTPException(401, { message: 'missing token' })
        try {
          await verifyJwt(clientPayload, env('JWT_SECRET'))
        } catch {
          throw new HTTPException(401, { message: 'invalid token' })
        }
        return {
          allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
          maximumSizeInBytes: 8 * 1024 * 1024, // 8 MB
          addRandomSuffix: true,
        }
      },
      // Vercel Blob calls this server-side once the upload finishes. The trade
      // association is done by the client (PATCH /trades/:id), so nothing to do.
      onUploadCompleted: async () => {},
    })
    return c.json(json)
  } catch (e) {
    if (e instanceof HTTPException) throw e
    throw new HTTPException(400, { message: e instanceof Error ? e.message : 'upload failed' })
  }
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

  const set: Partial<TradeRow> = {}
  if (input.status !== undefined) {
    set.status = input.status
    if (input.status !== 'open' && set.closedAt === undefined) set.closedAt = new Date()
  }
  if (input.exitPrice !== undefined) set.exitPrice = input.exitPrice != null ? String(input.exitPrice) : null
  if (input.realizedR !== undefined) set.realizedR = input.realizedR != null ? String(input.realizedR) : null
  if (input.followedPlan !== undefined) set.followedPlan = input.followedPlan
  if (input.mistakeTags !== undefined) set.mistakeTags = input.mistakeTags
  if (input.lesson !== undefined) set.lesson = input.lesson
  if (input.notes !== undefined) set.notes = input.notes
  if (input.screenshotUrl !== undefined) set.screenshotUrl = input.screenshotUrl
  // any review field present marks it reviewed
  if (input.followedPlan !== undefined || input.lesson !== undefined || input.mistakeTags !== undefined) {
    set.reviewedAt = new Date()
  }

  const [row] = await db
    .update(trades)
    .set(set)
    .where(and(eq(trades.id, id), eq(trades.userId, userId)))
    .returning()

  if (!row) return c.json({ error: 'not found' }, 404)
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
