import type { WorkSession } from './types'
import { addDays, startOfWeek, toLocalDateKey } from './time'

/** Monday-first by default. Becomes a setting in Stage 4. */
export const DEFAULT_WEEK_START: 0 | 1 = 1

export interface DayData {
  /** Local calendar date, YYYY-MM-DD. */
  key: string
  date: Date
  /** All of the day's sessions (including a running one), earliest first. */
  sessions: WorkSession[]
  /** Minutes from completed sessions only. */
  minutes: number
}

export interface WeekData {
  startKey: string
  endKey: string
  days: DayData[]
  minutes: number
  /** Completed sessions only. */
  sessionCount: number
  hasRunning: boolean
}

/**
 * Groups sessions into the seven days starting at `weekStart`. This is the
 * single source of truth for weekly hours; the invoice uses the same numbers.
 * A session belongs to the local date it started on, even if it ends after midnight.
 */
export function buildWeek(sessions: WorkSession[], weekStart: Date): WeekData {
  const days: DayData[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i)
    return { key: toLocalDateKey(date), date, sessions: [], minutes: 0 }
  })
  const byKey = new Map(days.map((d) => [d.key, d]))

  for (const s of sessions) {
    const day = byKey.get(s.date)
    if (!day) continue
    day.sessions.push(s)
    if (s.end !== null) day.minutes += s.durationMinutes
  }
  for (const d of days) d.sessions.sort((a, b) => a.start.localeCompare(b.start))

  const all = days.flatMap((d) => d.sessions)
  return {
    startKey: days[0].key,
    endKey: days[6].key,
    days,
    minutes: days.reduce((sum, d) => sum + d.minutes, 0),
    sessionCount: all.filter((s) => s.end !== null).length,
    hasRunning: all.some((s) => s.end === null),
  }
}

/** The week (start date) containing `d`. */
export function weekStartFor(d: Date, weekStartsOn: 0 | 1 = DEFAULT_WEEK_START): Date {
  return startOfWeek(d, weekStartsOn)
}
