import { SignJWT, jwtVerify } from 'jose'

/**
 * Auth = the trust boundary. We verify Telegram's initData HMAC server-side on
 * every /api/auth, then hand the client a short-lived JWT that every other route
 * checks. The client never asserts its own identity.
 */

const JWT_ISSUER = 'cockpit'
const JWT_AUDIENCE = 'cockpit-app'
const JWT_TTL = '7d'
const MAX_AUTH_AGE_SECONDS = 60 * 60 * 24 // reject initData older than 24h
const CLOCK_SKEW_SECONDS = 60 * 5 // tolerate 5 min skew before rejecting future-dated auth_date

export interface TelegramUser {
  id: number
  username?: string
  first_name?: string
  last_name?: string
}

export interface JwtClaims {
  uid: string // our users.id (uuid)
  tg: number // telegram_id
}

function getKey(secret: string): Uint8Array {
  return new TextEncoder().encode(secret)
}

async function hmacSha256(key: ArrayBuffer | Uint8Array, message: string): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key as BufferSource,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(message))
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let mismatch = 0
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return mismatch === 0
}

/**
 * Verify Telegram Mini App initData per the official spec:
 *   secret = HMAC_SHA256(key="WebAppData", msg=bot_token)
 *   hash   = HMAC_SHA256(key=secret, msg=data_check_string)
 * where data_check_string is the sorted "key=value" pairs (excluding `hash`)
 * joined by "\n". Also rejects stale auth_date.
 */
export async function verifyInitData(
  initData: string,
  botToken: string,
): Promise<TelegramUser> {
  const params = new URLSearchParams(initData)
  const hash = params.get('hash')
  if (!hash) throw new Error('initData missing hash')

  // 1) Verify the HMAC signature FIRST — do not trust any field (incl.
  //    auth_date) until the whole payload is proven to be signed by the bot.
  const pairs: string[] = []
  for (const [key, value] of params.entries()) {
    if (key === 'hash') continue
    pairs.push(`${key}=${value}`)
  }
  pairs.sort()
  const dataCheckString = pairs.join('\n')

  const secret = await hmacSha256(new TextEncoder().encode('WebAppData'), botToken)
  const computed = toHex(await hmacSha256(secret, dataCheckString))
  if (!timingSafeEqual(computed, hash)) throw new Error('initData hash mismatch')

  // 2) Payload is authentic — now enforce the auth_date freshness window.
  //    Reject both stale (replay) and future-dated (forged clock) timestamps.
  const authDate = Number(params.get('auth_date'))
  if (!Number.isFinite(authDate)) throw new Error('initData missing auth_date')
  const ageSeconds = Math.floor(Date.now() / 1000) - authDate
  if (ageSeconds > MAX_AUTH_AGE_SECONDS) throw new Error('initData expired')
  if (ageSeconds < -CLOCK_SKEW_SECONDS) throw new Error('initData auth_date is in the future')

  // 3) Extract the verified user.
  const userRaw = params.get('user')
  if (!userRaw) throw new Error('initData missing user')
  const user = JSON.parse(userRaw) as TelegramUser
  if (typeof user.id !== 'number') throw new Error('initData user has no id')
  return user
}

export async function issueJwt(claims: JwtClaims, secret: string): Promise<string> {
  return new SignJWT({ tg: claims.tg })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(claims.uid)
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(JWT_TTL)
    .sign(getKey(secret))
}

export async function verifyJwt(token: string, secret: string): Promise<JwtClaims> {
  const { payload } = await jwtVerify(token, getKey(secret), {
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  })
  if (!payload.sub || typeof payload.tg !== 'number') throw new Error('invalid jwt claims')
  return { uid: payload.sub, tg: payload.tg }
}
