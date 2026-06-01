/**
 * Per-user local time, derived from an IANA timezone string using Intl.
 * The cron endpoints are hit hourly (UTC); all "is it this user's slot?" logic
 * lives here so a single trigger can serve every timezone.
 */
export interface LocalNow {
  hour: number // 0-23
  weekday: number // 0=Sunday .. 6=Saturday
  date: string // YYYY-MM-DD (local)
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
}

export function localNow(timezone: string, at: Date = new Date()): LocalNow {
  // Fall back to UTC if the stored tz is somehow invalid.
  let tz = timezone
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
  } catch {
    tz = 'UTC'
  }

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour12: false,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
  }).formatToParts(at)

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  const hour = Number(get('hour')) % 24
  const weekday = WEEKDAY_INDEX[get('weekday')] ?? 0
  const date = `${get('year')}-${get('month')}-${get('day')}`
  return { hour, weekday, date }
}
