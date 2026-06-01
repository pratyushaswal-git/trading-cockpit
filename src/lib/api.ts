/**
 * Typed fetch client. Holds the JWT in memory (never localStorage) and attaches
 * it as a Bearer token. All shapes come from shared/types so client and server
 * never drift.
 */
import { upload } from '@vercel/blob/client'
import type {
  AuthResponse,
  CreateTrade,
  Settings,
  SettingsPatch,
  UpdateTrade,
} from '@shared/types'

let token: string | null = null
export function setToken(t: string | null) {
  token = t
}
export function getToken() {
  return token
}

class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const res = await fetch(`/api${path}`, { ...init, headers })
  if (!res.ok) {
    let message = res.statusText
    try {
      const body = (await res.json()) as { error?: string }
      if (body.error) message = body.error
    } catch {
      /* ignore */
    }
    throw new ApiError(res.status, message)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

// ---- domain types returned by the API (numerics as numbers) ----
export interface ApiTrade {
  id: string
  instrument: string
  direction: 'long' | 'short'
  setup: string[]
  timeframe: string | null
  entry: number | null
  stopLoss: number | null
  takeProfit: number | null
  riskPct: number | null
  plannedRr: number | null
  emotion: string | null
  session: string | null
  checklist: Record<string, boolean>
  gatePassed: boolean
  ruleBreak: boolean
  status: 'open' | 'win' | 'loss' | 'breakeven'
  exitPrice: number | null
  realizedR: number | null
  screenshotUrl: string | null
  notes: string | null
  followedPlan: boolean | null
  mistakeTags: string[] | null
  lesson: string | null
  reviewedAt: string | null
  openedAt: string
  closedAt: string | null
}

export interface GroupStat {
  trades: number
  winRate: number | null
  avgR: number | null
  totalR: number
}

export interface ApiStats {
  totalTrades: number
  closedTrades: number
  disciplineScore: number | null
  winRate: number | null
  avgR: number | null
  expectancy: number | null
  profitFactor: number | null
  avgWin: number | null
  avgLoss: number | null
  largestWin: number | null
  largestLoss: number | null
  ruleAdherence: number | null
  rulesBrokenOnLossesPct: number | null
  topMistake: { tag: string; count: number } | null
  revengeTrades: number
  cleanStreak: number
  equityCurve: { t: string; r: number }[]
  byInstrument: Record<string, GroupStat>
  bySetup: Record<string, GroupStat>
}

export const api = {
  auth: (initData: string) =>
    request<AuthResponse>('/auth', { method: 'POST', body: JSON.stringify({ initData }) }),

  listTrades: (params: Record<string, string | undefined> = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v != null) as [string, string][],
    )
    const suffix = qs.toString() ? `?${qs}` : ''
    return request<{ trades: ApiTrade[]; nextCursor: string | null }>(`/trades${suffix}`)
  },

  createTrade: (body: CreateTrade) =>
    request<ApiTrade>('/trades', { method: 'POST', body: JSON.stringify(body) }),

  updateTrade: (id: string, body: UpdateTrade) =>
    request<ApiTrade>(`/trades/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),

  deleteTrade: (id: string) =>
    request<{ ok: true }>(`/trades/${id}`, { method: 'DELETE' }),

  stats: () => request<ApiStats>('/stats'),

  getSettings: () => request<Settings>('/settings'),
  patchSettings: (body: SettingsPatch) =>
    request<Settings>('/settings', { method: 'PATCH', body: JSON.stringify(body) }),

  // Browser → Vercel Blob direct upload. The JWT rides in clientPayload because
  // upload() can't set an Authorization header; the server verifies it.
  uploadScreenshot: async (file: File): Promise<string> => {
    if (!token) throw new ApiError(401, 'not authenticated')
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const blob = await upload(`screenshots/${Date.now()}-${safeName}`, file, {
      access: 'public',
      handleUploadUrl: '/api/blob/upload',
      clientPayload: token,
    })
    return blob.url
  },
}

export { ApiError }
