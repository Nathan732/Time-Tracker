import { invoicedSessionMap } from './invoice'
import type { Settings } from './settings'
import { addDays, fromLocalDateKey, startOfWeek, toLocalDateKey } from './time'
import type { Invoice, WorkSession } from './types'

export interface UnbilledWeek {
  startKey: string
  endKey: string
  /** Minutes in completed sessions of this week that aren't on any invoice. */
  minutes: number
  sessions: number
}

/**
 * Weeks that contain completed sessions not yet on any invoice, newest first.
 * Looks at the session level, so a session added to an already-invoiced week
 * still makes that week show up.
 */
export function unbilledWeeks(
  sessions: WorkSession[],
  invoices: Invoice[],
  weekStartsOn: 0 | 1,
  now: Date,
  opts: { includeCurrent?: boolean; maxWeeks?: number } = {},
): UnbilledWeek[] {
  const billed = invoicedSessionMap(invoices)
  const currentStart = toLocalDateKey(startOfWeek(now, weekStartsOn))
  const weeks = new Map<string, UnbilledWeek>()

  for (const s of sessions) {
    if (s.end === null || billed.has(s.id)) continue
    const start = toLocalDateKey(startOfWeek(fromLocalDateKey(s.date), weekStartsOn))
    if (!opts.includeCurrent && start >= currentStart) continue
    let w = weeks.get(start)
    if (!w) {
      w = { startKey: start, endKey: toLocalDateKey(addDays(fromLocalDateKey(start), 6)), minutes: 0, sessions: 0 }
      weeks.set(start, w)
    }
    w.minutes += s.durationMinutes
    w.sessions += 1
  }
  return [...weeks.values()]
    .sort((a, b) => b.startKey.localeCompare(a.startKey))
    .slice(0, opts.maxWeeks ?? 8)
}

/** Days since the start of the week, 0-6, for a weekday number (0 = Sunday). */
function dayOffset(weekday: number, weekStartsOn: 0 | 1): number {
  return (weekday - weekStartsOn + 7) % 7
}

/**
 * True from the reminder time on the reminder day until the end of that week.
 * (The next week's first days are covered by the "not yet invoiced" list.)
 */
export function isReminderDue(now: Date, app: Settings['app']): boolean {
  if (!app.reminderEnabled) return false
  const today = dayOffset(now.getDay(), app.weekStartsOn)
  const target = dayOffset(app.reminderDay, app.weekStartsOn)
  if (today < target) return false
  if (today > target) return true
  const [h, m] = app.reminderTime.split(':').map(Number)
  return now.getHours() * 60 + now.getMinutes() >= h * 60 + m
}

export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// ---------- calendar reminder (.ics) ----------

const pad = (n: number) => String(n).padStart(2, '0')
const icsLocal = (d: Date) =>
  `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`
const icsUtc = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`

/** The next date at or after `now` that falls on the given weekday and time. */
export function nextOccurrence(now: Date, weekday: number, time: string): Date {
  const [h, m] = time.split(':').map(Number)
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m)
  next.setDate(next.getDate() + ((weekday - now.getDay() + 7) % 7))
  if (next.getTime() < now.getTime()) next.setDate(next.getDate() + 7)
  return next
}

const ICS_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

/**
 * A weekly repeating calendar event with an alert. Importing it into the phone's
 * Calendar gives a reminder that fires even when the app is closed, which a web
 * app can't do on its own without a server. Uses floating local time, so it
 * follows the device's time zone.
 */
export function buildReminderIcs(app: Settings['app'], now: Date): string {
  const start = nextOccurrence(now, app.reminderDay, app.reminderTime)
  const end = new Date(start.getTime() + 15 * 60_000)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Time Tracker//Invoice reminder//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    // A fixed ID means importing it again updates the same event instead of adding a duplicate.
    'UID:time-tracker-weekly-invoice-reminder@time-tracker.local',
    `DTSTAMP:${icsUtc(now)}`,
    `DTSTART:${icsLocal(start)}`,
    `DTEND:${icsLocal(end)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${ICS_DAYS[app.reminderDay]}`,
    'SUMMARY:Send your weekly invoice',
    'DESCRIPTION:Open Time Tracker\\, review your timesheet and send your invoice.',
    'BEGIN:VALARM',
    'TRIGGER:PT0S',
    'ACTION:DISPLAY',
    'DESCRIPTION:Send your weekly invoice',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.join('\r\n') + '\r\n'
}
