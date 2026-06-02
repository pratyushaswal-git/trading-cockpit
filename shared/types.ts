import { z } from 'zod'

/**
 * Shared zod schemas — imported by both client and server.
 * The server treats these as the trust boundary: every request body is parsed
 * here before it touches the database. Do not duplicate these shapes elsewhere.
 */

// ---------- enums ----------
export const Direction = z.enum(['long', 'short'])
export type Direction = z.infer<typeof Direction>

export const SetupTag = z.enum(['BOS', 'CHoCH', 'OB'])
export type SetupTag = z.infer<typeof SetupTag>

export const Emotion = z.enum(['Calm', 'Confident', 'FOMO', 'Revenge', 'Bored', 'Anxious'])
export type Emotion = z.infer<typeof Emotion>

export const Session = z.enum(['Asia', 'London', 'NY'])
export type Session = z.infer<typeof Session>

export const TradeStatus = z.enum(['open', 'win', 'loss', 'breakeven'])
export type TradeStatus = z.infer<typeof TradeStatus>

// ---------- defaults ----------
export const DEFAULT_CHECKLIST_RULES = [
  'Structure shift confirmed — BOS or CHoCH on entry timeframe',
  'Valid Order Block / POI at entry',
  'HTF bias aligned — not fighting the higher timeframe',
  'Risk ≤ max % and SL placed at invalidation',
  'Emotional check — calm; not revenge / FOMO / bored',
] as const

export const DEFAULT_INSTRUMENTS = ['XAUUSD', 'BTCUSD'] as const

export const DEFAULT_MISTAKE_TAGS = [
  'Moved SL',
  'Closed early',
  'No clear setup',
  'Revenge entry',
  'FOMO entry',
  'Oversized',
  'Ignored HTF',
  'Chased entry',
  'Took profit too early',
  'Let loser run',
] as const

// ---------- strategy presets ----------
export const StrategySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(40),
  rules: z.array(z.string().min(1)).max(20),
})
export type Strategy = z.infer<typeof StrategySchema>

// ---------- settings ----------
export const SettingsSchema = z.object({
  timezone: z.string().min(1),
  maxRiskPct: z.number().min(0).max(100),
  reviewHour: z.number().int().min(0).max(23),
  weeklyDay: z.number().int().min(0).max(6),
  weeklyHour: z.number().int().min(0).max(23),
  instruments: z.array(z.string().min(1).max(20)).max(30),
  strategies: z.array(StrategySchema).max(20),
  checklistRules: z.array(z.string().min(1)).max(20),
  mistakeTags: z.array(z.string().min(1)).max(40),
})
export type Settings = z.infer<typeof SettingsSchema>

export const SettingsPatchSchema = SettingsSchema.partial()
export type SettingsPatch = z.infer<typeof SettingsPatchSchema>

// ---------- trades ----------
// checklist is a map of { ruleText: checked }
export const ChecklistSchema = z.record(z.string(), z.boolean())
export type Checklist = z.infer<typeof ChecklistSchema>

export const CreateTradeSchema = z.object({
  instrument: z.string().min(1).max(20),
  direction: Direction,
  setup: z.array(SetupTag).default([]),
  strategy: z.string().max(40).optional(),
  timeframe: z.string().max(10).optional(),
  entry: z.number(),
  stopLoss: z.number().optional(),
  takeProfit: z.number().optional(),
  riskPct: z.number().min(0).max(100).optional(),
  emotion: Emotion.optional(),
  session: Session.optional(),
  checklist: ChecklistSchema.default({}),
  notes: z.string().max(2000).optional(),
})
export type CreateTrade = z.infer<typeof CreateTradeSchema>

// outcome + review updates
export const UpdateTradeSchema = z
  .object({
    // outcome / review
    status: TradeStatus,
    exitPrice: z.number().nullable(),
    realizedR: z.number().nullable(),
    followedPlan: z.boolean(),
    mistakeTags: z.array(z.string()).max(40),
    lesson: z.string().max(1000),
    notes: z.string().max(2000),
    // editable plan / context (fix mistakes after logging)
    instrument: z.string().min(1).max(20),
    direction: Direction,
    setup: z.array(SetupTag),
    strategy: z.string().max(40).nullable(),
    timeframe: z.string().max(10).nullable(),
    entry: z.number(),
    stopLoss: z.number().nullable(),
    takeProfit: z.number().nullable(),
    riskPct: z.number().min(0).max(100).nullable(),
    emotion: z.string().max(20).nullable(),
    session: z.string().max(20).nullable(),
  })
  .partial()
export type UpdateTrade = z.infer<typeof UpdateTradeSchema>

// ---------- list query ----------
export const TradeListQuerySchema = z.object({
  instrument: z.string().optional(),
  setup: SetupTag.optional(),
  outcome: TradeStatus.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().optional(), // ISO opened_at of the last row seen
})
export type TradeListQuery = z.infer<typeof TradeListQuerySchema>

// ---------- auth ----------
export const AuthRequestSchema = z.object({
  initData: z.string().min(1),
})
export type AuthRequest = z.infer<typeof AuthRequestSchema>

export const AuthResponseSchema = z.object({
  token: z.string(),
  user: z.object({
    id: z.string(),
    telegramId: z.number(),
    username: z.string().nullable(),
    firstName: z.string().nullable(),
  }),
})
export type AuthResponse = z.infer<typeof AuthResponseSchema>

// ---------- helpers ----------
/**
 * Planned R:R, sign-aware by direction. Returns null when it can't be computed
 * (missing SL/TP, or zero risk distance). Mirrored on client and server so the
 * gate and the form agree.
 */
export function plannedRR(input: {
  direction: Direction
  entry: number
  stopLoss?: number | null
  takeProfit?: number | null
}): number | null {
  const { direction, entry, stopLoss, takeProfit } = input
  if (stopLoss == null || takeProfit == null) return null
  const risk = direction === 'long' ? entry - stopLoss : stopLoss - entry
  const reward = direction === 'long' ? takeProfit - entry : entry - takeProfit
  if (risk <= 0) return null
  return reward / risk
}

/**
 * Realized R from an exit price, sign-aware. Same risk denominator as the plan
 * (entry → stop), so closing a trade just needs the exit price. Returns null
 * when it can't be computed (no stop, or zero risk distance).
 */
export function realizedRFromExit(input: {
  direction: Direction
  entry: number
  stopLoss?: number | null
  exit: number
}): number | null {
  return plannedRR({
    direction: input.direction,
    entry: input.entry,
    stopLoss: input.stopLoss,
    takeProfit: input.exit,
  })
}

/** gate_passed = every rule in the checklist is checked (and there is at least one). */
export function gatePassed(checklist: Checklist): boolean {
  const values = Object.values(checklist)
  return values.length > 0 && values.every(Boolean)
}
