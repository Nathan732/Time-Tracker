const MS_PER_MINUTE = 60_000

/**
 * Whole minutes between two instants, never negative. Counted between
 * minute boundaries so the duration always matches the HH:MM times displayed
 * (e.g. 1:05:37 to 9:05:00 is 8h, not 7h 59m).
 */
export function minutesBetween(startIso: string, end: Date | string): number {
  const endMs = typeof end === 'string' ? Date.parse(end) : end.getTime()
  const startMin = Math.floor(Date.parse(startIso) / MS_PER_MINUTE)
  return Math.max(0, Math.floor(endMs / MS_PER_MINUTE) - startMin)
}

/** Local calendar date as YYYY-MM-DD. */
export function toLocalDateKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Parse a YYYY-MM-DD key as a local-midnight Date. */
export function fromLocalDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** First day of the week containing `d`. weekStartsOn: 0 = Sunday, 1 = Monday. */
export function startOfWeek(d: Date, weekStartsOn: 0 | 1 = 1): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const diff = (out.getDay() - weekStartsOn + 7) % 7
  out.setDate(out.getDate() - diff)
  return out
}

export function addDays(d: Date, days: number): Date {
  const out = new Date(d)
  out.setDate(out.getDate() + days)
  return out
}

/** "2h 05m" style for lists and summaries. */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}m`
  return `${h}h ${String(m).padStart(2, '0')}m`
}

/** "HH:MM:SS" for the live timer, from a millisecond span. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':')
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** Value for <input type="datetime-local"> in local time: YYYY-MM-DDTHH:mm */
export function toInputValue(iso: string): string {
  const d = new Date(iso)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${toLocalDateKey(d)}T${hh}:${mm}`
}

/** Inverse of toInputValue. Null if empty or unparseable. */
export function fromInputValue(value: string): string | null {
  if (!value) return null
  // A date-time without an offset is interpreted as local time.
  const ms = new Date(value).getTime()
  return Number.isNaN(ms) ? null : new Date(ms).toISOString()
}

/** "Sat, Dec 19" */
export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

/** Money is held as integer cents; USD only. */
export function formatUsd(cents: number): string {
  return (cents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
  })
}
