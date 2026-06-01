import type { IncomingMessage, ServerResponse } from 'node:http'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { put } from '@vercel/blob'

// Standalone Vercel Node function (the Edge runtime can't run @vercel/blob's
// server upload). Deliberately built from only Node built-ins + the server
// `@vercel/blob` entry — no jose, no @vercel/blob/client, no hono adapter —
// to avoid the import-time crashes those caused on this runtime.
export const config = { runtime: 'nodejs' }

const MAX_BYTES = 4 * 1024 * 1024 // Vercel serverless body limit is ~4.5 MB

function env(key: string): string {
  const v = process.env[key]
  if (!v) throw new Error(`${key} is not set`)
  return v
}

function b64urlToBuf(s: string): Buffer {
  return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')
}

/** Minimal HS256 JWT verify (matches issueJwt in src/server/auth.ts) — no jose. */
function verifyHS256(token: string, secret: string): void {
  const parts = token.split('.')
  if (parts.length !== 3) throw new Error('malformed token')
  const [h, p, sig] = parts
  const expected = createHmac('sha256', secret).update(`${h}.${p}`).digest()
  const actual = b64urlToBuf(sig)
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw new Error('bad signature')
  }
  const payload = JSON.parse(b64urlToBuf(p).toString('utf8')) as {
    exp?: number
    iss?: string
    aud?: string
  }
  if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) throw new Error('expired')
  if (payload.iss !== 'cockpit' || payload.aud !== 'cockpit-app') throw new Error('bad claims')
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status
  res.setHeader('content-type', 'application/json')
  res.end(JSON.stringify(body))
}

/**
 * Server-side screenshot upload: the browser POSTs the raw image bytes here with
 * a Bearer JWT; we verify it, then stream the bytes into Vercel Blob via put().
 */
export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'method not allowed' })

  // auth
  const header = req.headers['authorization']
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return sendJson(res, 401, { error: 'missing token' })
  try {
    verifyHS256(token, env('JWT_SECRET'))
  } catch {
    return sendJson(res, 401, { error: 'invalid token' })
  }

  // content type — accept any image/* (mobile pickers send heic/heif/etc.)
  const contentType = (req.headers['content-type'] ?? '').split(';')[0].trim() || 'image/jpeg'
  if (!contentType.startsWith('image/')) {
    return sendJson(res, 400, { error: `unsupported type: ${contentType}` })
  }

  // read body (capped)
  const chunks: Buffer[] = []
  let total = 0
  try {
    for await (const chunk of req) {
      const buf = chunk as Buffer
      total += buf.length
      if (total > MAX_BYTES) return sendJson(res, 413, { error: 'file too large (max 4 MB)' })
      chunks.push(buf)
    }
  } catch {
    return sendJson(res, 400, { error: 'failed to read upload' })
  }
  const body = Buffer.concat(chunks)
  if (body.length === 0) return sendJson(res, 400, { error: 'empty upload' })

  // filename
  const url = new URL(req.url ?? '/', 'http://localhost')
  const raw = url.searchParams.get('filename') ?? 'screenshot'
  const safe = raw.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80)

  try {
    const blob = await put(`screenshots/${Date.now()}-${safe}`, body, {
      access: 'public',
      contentType,
      addRandomSuffix: true,
    })
    return sendJson(res, 200, { url: blob.url })
  } catch (e) {
    return sendJson(res, 500, { error: e instanceof Error ? e.message : 'upload failed' })
  }
}
