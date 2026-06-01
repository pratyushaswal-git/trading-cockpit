import { Hono } from 'hono'
import { handle } from '@hono/node-server/vercel'
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { verifyJwt } from '../../src/server/auth'

// Standalone Node function (kept OFF the Edge runtime + out of the main API
// function): @vercel/blob's server-side handleUpload pulls in Node core modules
// (undici/stream) the Edge runtime can't provide. We use @hono/node-server's
// Vercel adapter because Vercel's Node runtime hands functions a Node (req,res)
// pair, not a Web Request — this adapter bridges the two.
export const config = { runtime: 'nodejs' }

function env(key: string): string {
  const v = process.env[key]
  if (!v) throw new Error(`${key} is not set`)
  return v
}

const app = new Hono()

/**
 * Mints a short-lived Vercel Blob client token so the browser can upload a
 * chart screenshot directly. `upload()` can't send an Authorization header, so
 * the JWT rides in `clientPayload` and is verified here before any token issues.
 */
app.post('*', async (c) => {
  let body: HandleUploadBody
  try {
    body = (await c.req.json()) as HandleUploadBody
  } catch {
    return c.json({ error: 'invalid body' }, 400)
  }
  try {
    const json = await handleUpload({
      body,
      request: c.req.raw,
      onBeforeGenerateToken: async (_pathname, clientPayload) => {
        if (!clientPayload) throw new Error('missing token')
        await verifyJwt(clientPayload, env('JWT_SECRET')) // throws if invalid
        return {
          allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
          maximumSizeInBytes: 8 * 1024 * 1024, // 8 MB
          addRandomSuffix: true,
        }
      },
      // Vercel Blob calls this once the upload finishes. The trade association is
      // done client-side (PATCH /trades/:id), so there's nothing to persist here.
      onUploadCompleted: async () => {},
    })
    return c.json(json)
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : 'upload failed' }, 400)
  }
})

export default handle(app)
