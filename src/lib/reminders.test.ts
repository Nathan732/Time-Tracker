import { describe, expect, it } from 'vitest'
import { buildInvoice } from './invoice'
import { buildReminderIcs, isReminderDue, nextOccurrence, unbilledWeeks } from './reminders'
import { applyFields } from './sessions'
import { DEFAULT_SETTINGS, normalizeSettings } from './settings'
import { toLocalDateKey } from './time'

const at = (m: number, d: number, h = 12, min = 0) => new Date(2026, m - 1, d, h, min)
const session = (m: number, d: number, sh = 9, eh = 10) =>
  applyFields(null, { start: at(m, d, sh).toISOString(), end: at(m, d, eh).toISOString(), description: 'Work' }, at(m, d, eh))

const app = DEFAULT_SETTINGS.app // Friday 16:00, Monday-first

describe('isReminderDue', () => {
  // Dec 14, 2026 is a Monday; Friday is Dec 18.
  it('is not due before the reminder day', () => {
    expect(isReminderDue(at(12, 14, 17), app)).toBe(false) // Monday
    expect(isReminderDue(at(12, 17, 23, 59), app)).toBe(false) // Thursday night
  })

  it('becomes due at the reminder time on the reminder day', () => {
    expect(isReminderDue(at(12, 18, 15, 59), app)).toBe(false)
    expect(isReminderDue(at(12, 18, 16, 0), app)).toBe(true)
    expect(isReminderDue(at(12, 18, 21, 30), app)).toBe(true)
  })

  it('stays due through the weekend, then resets on Monday', () => {
    expect(isReminderDue(at(12, 19, 9), app)).toBe(true) // Saturday
    expect(isReminderDue(at(12, 20, 9), app)).toBe(true) // Sunday
    expect(isReminderDue(at(12, 21, 9), app)).toBe(false) // next Monday
  })

  it('can be switched off', () => {
    expect(isReminderDue(at(12, 18, 17), { ...app, reminderEnabled: false })).toBe(false)
  })

  it('respects a Sunday week start', () => {
    const sunday = { ...app, weekStartsOn: 0 as const }
    expect(isReminderDue(at(12, 19, 9), sunday)).toBe(true) // Saturday is after Friday
    expect(isReminderDue(at(12, 20, 9), sunday)).toBe(false) // new week began on Sunday
  })
})

describe('unbilledWeeks', () => {
  const now = at(12, 19, 15) // Saturday of the week Dec 14-20
  const lastWeek = [session(12, 7), session(12, 8, 9, 12)]
  const thisWeek = [session(12, 15)]
  const all = [...lastWeek, ...thisWeek]

  const invoiceFor = (sessions: ReturnType<typeof session>[]) =>
    buildInvoice({
      settings: normalizeSettings({ personal: { name: 'L' }, payment: { hourlyRateCents: 2000 } }),
      sessions, hourlyRateCents: 2000, number: 'INV-0001', invoiceDate: '2026-12-14', dueDate: '2026-12-21',
      periodStart: '2026-12-07', periodEnd: '2026-12-13', charges: [], now,
    })

  it('lists past weeks with unbilled sessions, excluding the current week by default', () => {
    const weeks = unbilledWeeks(all, [], 1, now)
    expect(weeks).toHaveLength(1)
    expect(weeks[0]).toMatchObject({ startKey: '2026-12-07', endKey: '2026-12-13', sessions: 2, minutes: 60 + 180 })
  })

  it('can include the current week, newest first', () => {
    const weeks = unbilledWeeks(all, [], 1, now, { includeCurrent: true })
    expect(weeks.map((w) => w.startKey)).toEqual(['2026-12-14', '2026-12-07'])
  })

  it('drops a week once all its sessions are invoiced', () => {
    expect(unbilledWeeks(all, [invoiceFor(lastWeek)], 1, now)).toEqual([])
  })

  it('shows an invoiced week again when a session is added to it later', () => {
    const late = session(12, 10, 14, 16)
    const weeks = unbilledWeeks([...all, late], [invoiceFor(lastWeek)], 1, now)
    expect(weeks).toHaveLength(1)
    expect(weeks[0]).toMatchObject({ startKey: '2026-12-07', sessions: 1, minutes: 120 })
  })

  it('ignores running sessions', () => {
    const running = { ...session(12, 9), end: null, durationMinutes: 0 }
    expect(unbilledWeeks([running], [], 1, now)).toEqual([])
  })

  it('limits how many weeks come back', () => {
    const many = Array.from({ length: 12 }, (_, i) => session(10, 5 + i * 0 + 0, 9, 10)).map((s, i) => ({
      ...s, id: `s${i}`, date: toLocalDateKey(new Date(2026, 9, 1 + i * 7)),
    }))
    expect(unbilledWeeks(many, [], 1, now, { maxWeeks: 3 })).toHaveLength(3)
  })
})

describe('calendar reminder', () => {
  const now = at(12, 19, 10) // Saturday

  it('finds the next occurrence of a weekday and time', () => {
    const next = nextOccurrence(now, 5, '16:00')
    expect(toLocalDateKey(next)).toBe('2026-12-25')
    expect(next.getHours()).toBe(16)
    // Same day, time still ahead -> today
    expect(toLocalDateKey(nextOccurrence(at(12, 18, 9), 5, '16:00'))).toBe('2026-12-18')
    // Same day, time already passed -> next week
    expect(toLocalDateKey(nextOccurrence(at(12, 18, 17), 5, '16:00'))).toBe('2026-12-25')
  })

  it('produces a valid weekly repeating event with an alert', () => {
    const ics = buildReminderIcs(app, now)
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=FR')
    expect(ics).toContain('DTSTART:20261225T160000')
    expect(ics).toContain('DTEND:20261225T161500')
    expect(ics).toContain('BEGIN:VALARM')
    expect(ics).toContain('UID:time-tracker-weekly-invoice-reminder@time-tracker.local')
    expect(ics.split('\r\n').every((l) => !l.includes('\n'))).toBe(true)
  })

  it('uses the configured day', () => {
    expect(buildReminderIcs({ ...app, reminderDay: 1, reminderTime: '09:30' }, now)).toContain('BYDAY=MO')
  })

  it('never includes anything private', () => {
    expect(buildReminderIcs(app, now)).not.toMatch(/\$|@example|Lily|Dominique/)
  })
})

describe('reminder settings', () => {
  it('rejects invalid values', () => {
    const s = normalizeSettings({ app: { reminderDay: 9, reminderTime: '25:99', reminderEnabled: 'yes' } })
    expect(s.app.reminderDay).toBe(5)
    expect(s.app.reminderTime).toBe('16:00')
    expect(s.app.reminderEnabled).toBe(true)
  })

  it('keeps valid values', () => {
    const s = normalizeSettings({ app: { reminderDay: 4, reminderTime: '08:15', reminderEnabled: false } })
    expect(s.app).toMatchObject({ reminderDay: 4, reminderTime: '08:15', reminderEnabled: false })
  })
})
