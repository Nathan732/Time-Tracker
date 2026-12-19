import { describe, expect, it } from 'vitest'
import { applyFields, startActive } from './sessions'
import { buildWeek, weekStartFor } from './timesheet'
import { toLocalDateKey } from './time'

const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m)

function done(start: Date, end: Date, description = '') {
  return applyFields(
    null,
    { start: start.toISOString(), end: end.toISOString(), description },
    end,
  )
}

// Monday 2026-12-14 .. Sunday 2026-12-20
const monday = new Date(2026, 11, 14)

describe('weekStartFor', () => {
  it('finds Monday for any day in the week', () => {
    expect(toLocalDateKey(weekStartFor(at(14, 9), 1))).toBe('2026-12-14')
    expect(toLocalDateKey(weekStartFor(at(17, 9), 1))).toBe('2026-12-14')
    expect(toLocalDateKey(weekStartFor(at(20, 23, 59), 1))).toBe('2026-12-14')
  })

  it('treats Sunday as the start of the next week when Monday-first', () => {
    expect(toLocalDateKey(weekStartFor(at(21, 0, 1), 1))).toBe('2026-12-21')
  })

  it('supports Sunday-first weeks', () => {
    expect(toLocalDateKey(weekStartFor(at(17, 9), 0))).toBe('2026-12-13')
  })
})

describe('buildWeek', () => {
  const sessions = [
    done(at(15, 13), at(15, 14, 30), 'Afternoon'),
    done(at(15, 9), at(15, 11), 'Morning'),
    done(at(18, 10), at(18, 10, 45)),
    done(at(13, 9), at(13, 17), 'Previous week'),
    done(at(21, 9), at(21, 10), 'Next week'),
  ]
  const week = buildWeek(sessions, monday)

  it('always returns seven days, Monday to Sunday', () => {
    expect(week.days.map((d) => d.key)).toEqual([
      '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17',
      '2026-12-18', '2026-12-19', '2026-12-20',
    ])
    expect(week.startKey).toBe('2026-12-14')
    expect(week.endKey).toBe('2026-12-20')
  })

  it('excludes sessions from other weeks', () => {
    expect(week.sessionCount).toBe(3)
    expect(week.minutes).toBe(210 + 45)
  })

  it('totals each day and orders its sessions by start time', () => {
    const tue = week.days[1]
    expect(tue.minutes).toBe(120 + 90)
    expect(tue.sessions.map((s) => s.description)).toEqual(['Morning', 'Afternoon'])
    expect(week.days[0].sessions).toEqual([])
  })

  it('weekly total equals the sum of the daily totals', () => {
    expect(week.minutes).toBe(week.days.reduce((n, d) => n + d.minutes, 0))
  })

  it('keeps a session that crosses midnight on the day it started', () => {
    const late = done(at(16, 22), at(17, 2), 'Late night')
    const w = buildWeek([late], monday)
    expect(w.days[2].sessions).toHaveLength(1)
    expect(w.days[3].sessions).toHaveLength(0)
    expect(w.minutes).toBe(240)
  })

  it('lists a running session but does not count it in totals', () => {
    const running = startActive(at(16, 9))
    const w = buildWeek([...sessions, running], monday)
    expect(w.hasRunning).toBe(true)
    expect(w.days[2].sessions).toContain(running)
    expect(w.sessionCount).toBe(3)
    expect(w.minutes).toBe(210 + 45)
  })

  it('handles an empty week', () => {
    const w = buildWeek([], monday)
    expect(w.minutes).toBe(0)
    expect(w.sessionCount).toBe(0)
    expect(w.hasRunning).toBe(false)
  })
})
