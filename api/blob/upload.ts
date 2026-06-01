import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { verifyJwt } from '../../src/server/auth'

// Standalone Node function (kept OFF the Edge runtime + out of the main API
// function): @vercel/blob's server-side handleUpload pulls in Node core modules
// (undici/stream) the Edge runtime can't provide. Isolating it here means a
// Blob problem can never take down the core auth/trades API.
export const config = { runtime: 'nodejs' }

function env(key: string): string {
  const v = process.env[key]
  if (!v) throw new Error(`${key} is not set`)
  return v
}

/**
 * Mints a short-lived Vercel Blob client token so the browser can upload a
 * chart screenshot directly. `upload()` can't send an Authorization header, so
 * the JWT rides in `clientPayload` and is verified here before any token issues.
 */
export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return Response.json({ error: 'method not allowed' }, { status: 405 })
  }

  let body: HandleUploadBody
  try {
    body = (await request.json()) as HandleUploadBody
  } catch {
    return Response.json({ error: 'invalid body' }, { status: 400 })
  }

  try {
    const json = await handleUpload({
      body,
      request,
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
    return Response.json(json)
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : 'upload failed' }, { status: 400 })
  }
}
