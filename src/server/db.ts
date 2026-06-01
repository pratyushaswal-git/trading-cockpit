import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import * as schema from './schema'

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error('DATABASE_URL is not set')
}

// HTTP driver — built for serverless / one query per request. No connection to pool.
const sql = neon(databaseUrl)

export const db = drizzle(sql, { schema })
export { schema }
