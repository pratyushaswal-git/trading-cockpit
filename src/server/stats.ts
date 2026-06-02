import { eq, asc } from 'drizzle-orm'
import { db } from './db'
import { trades } from './schema'
import type { TradeRow } from './schema'

export interface GroupStat {
  trades: number
  winRate: number | null
  avgR: number | null
  totalR: number
}

export interface StatsResult {
  totalTrades: number
  closedTrades: number
  disciplineScore: number | null // recency-weighted % gate_passed && followed_plan
  winRate: number | null
  avgR: number | null
  expectancy: number | null
  profitFactor: number | null // gross win R / gross loss R
  avgWin: number | null // mean realized R of winners
  avgLoss: number | null // mean realized R of losers (negative)
  largestWin: number | null
  largestLoss: number | null
  ruleAdherence: number | null // followed_plan true / reviewed
  rulesBrokenOnLossesPct: number | null
  topMistake: { tag: string; count: number } | null
  revengeTrades: number
  cleanStreak: number
  equityCurve: { t: string; r: number }[] // cumulative realized R
  byInstrument: Record<string, GroupStat>
  bySetup: Record<string, GroupStat>
  byStrategy: Record<string, GroupStat>
}

const REVENGE_WINDOW_MIN = 30

function num(v: string | null): number | null {
  if (v == null) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

function rate(part: number, whole: number): number | null {
  return whole > 0 ? part / whole : null
}

function avg(xs: number[]): number | null {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null
}

/** Aggregate every metric the /stats screen needs, scoped to one user. */
export async function computeStats(userId: string): Promise<StatsResult> {
  const rows = await db
    .select()
    .from(trades)
    .where(eq(trades.userId, userId))
    .orderBy(asc(trades.openedAt))

  const total = rows.length
  const closed = rows.filter((r) => r.status !== 'open')
  const reviewed = rows.filter((r) => r.reviewedAt != null)
  const wins = closed.filter((r) => r.status === 'win')
  const losses = closed.filter((r) => r.status === 'loss')

  // Discipline score: recency-weighted share of trades that were gate_passed && followed_plan.
  // Weight grows linearly with recency (oldest = 1, newest = n).
  let discWeighted = 0
  let discWeight = 0
  reviewed.forEach((r, i) => {
    const w = i + 1
    discWeight += w
    if (r.gatePassed && r.followedPlan) discWeighted += w
  })
  const disciplineScore = discWeight > 0 ? discWeighted / discWeight : null

  // R metrics
  const rValues = closed.map((r) => num(r.realizedR)).filter((v): v is number => v != null)
  const avgR = avg(rValues)
  const winR = wins.map((r) => num(r.realizedR)).filter((v): v is number => v != null)
  const lossR = losses.map((r) => num(r.realizedR)).filter((v): v is number => v != null)
  const avgWin = avg(winR) ?? 0
  const avgLoss = Math.abs(avg(lossR) ?? 0)
  const winRate = rate(wins.length, closed.length)
  const expectancy =
    winRate != null ? winRate * avgWin - (1 - winRate) * avgLoss : null

  // Rule adherence + losses broken
  const followed = reviewed.filter((r) => r.followedPlan === true).length
  const ruleAdherence = rate(followed, reviewed.length)
  const lossesReviewed = losses.filter((r) => r.reviewedAt != null)
  const lossesBroken = lossesReviewed.filter((r) => r.ruleBreak || r.followedPlan === false).length
  const rulesBrokenOnLossesPct = rate(lossesBroken, lossesReviewed.length)

  // Top mistake tag
  const mistakeCounts = new Map<string, number>()
  for (const r of rows) {
    for (const tag of r.mistakeTags ?? []) {
      mistakeCounts.set(tag, (mistakeCounts.get(tag) ?? 0) + 1)
    }
  }
  let topMistake: StatsResult['topMistake'] = null
  for (const [tag, count] of mistakeCounts) {
    if (!topMistake || count > topMistake.count) topMistake = { tag, count }
  }

  // Revenge detection: opened within N min after a same-session loss, or tagged revenge.
  const revengeTrades = countRevengeTrades(rows)

  // Current clean streak (newest-first): gate_passed && not rule_break.
  let cleanStreak = 0
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i]
    if (r.gatePassed && !r.ruleBreak) cleanStreak++
    else break
  }

  // Profit factor + win/loss size profile
  const grossWin = winR.reduce((a, b) => a + b, 0)
  const grossLoss = Math.abs(lossR.reduce((a, b) => a + b, 0))
  const profitFactor = grossLoss > 0 ? grossWin / grossLoss : null
  const largestWin = winR.length ? Math.max(...winR) : null
  const largestLoss = lossR.length ? Math.min(...lossR) : null

  // Equity curve: cumulative realized R over closed trades in time order.
  let cum = 0
  const equityCurve = closed
    .filter((r) => num(r.realizedR) != null)
    .map((r) => {
      cum += num(r.realizedR) as number
      return { t: (r.closedAt ?? r.openedAt).toISOString(), r: cum }
    })

  return {
    totalTrades: total,
    closedTrades: closed.length,
    disciplineScore,
    winRate,
    avgR,
    expectancy,
    profitFactor,
    avgWin: avg(winR),
    avgLoss: avg(lossR),
    largestWin,
    largestLoss,
    ruleAdherence,
    rulesBrokenOnLossesPct,
    topMistake,
    revengeTrades,
    cleanStreak,
    equityCurve,
    byInstrument: breakdown(closed, (r) => [r.instrument]),
    bySetup: breakdown(closed, (r) => r.setup ?? []),
    byStrategy: breakdown(closed, (r) => (r.strategy ? [r.strategy] : [])),
  }
}

function countRevengeTrades(rows: TradeRow[]): number {
  let count = 0
  const lastLossBySession = new Map<string, number>() // session -> closedAt ms
  for (const r of rows) {
    const taggedRevenge =
      r.emotion === 'Revenge' || (r.mistakeTags ?? []).includes('Revenge entry')
    const session = r.session ?? '_'
    const openedMs = r.openedAt.getTime()
    const lastLoss = lastLossBySession.get(session)
    const soonAfterLoss =
      lastLoss != null && openedMs - lastLoss <= REVENGE_WINDOW_MIN * 60_000 && openedMs >= lastLoss
    if (taggedRevenge || soonAfterLoss) count++
    if (r.status === 'loss') {
      lastLossBySession.set(session, (r.closedAt ?? r.openedAt).getTime())
    }
  }
  return count
}

function breakdown(
  rows: TradeRow[],
  keysOf: (r: TradeRow) => string[],
): Record<string, GroupStat> {
  const groups = new Map<string, TradeRow[]>()
  for (const r of rows) {
    for (const k of keysOf(r)) {
      if (!groups.has(k)) groups.set(k, [])
      groups.get(k)!.push(r)
    }
  }
  const out: Record<string, GroupStat> = {}
  for (const [k, g] of groups) {
    const w = g.filter((r) => r.status === 'win').length
    const rs = g.map((r) => num(r.realizedR)).filter((v): v is number => v != null)
    out[k] = {
      trades: g.length,
      winRate: rate(w, g.length),
      avgR: avg(rs),
      totalR: rs.reduce((a, b) => a + b, 0),
    }
  }
  return out
}
