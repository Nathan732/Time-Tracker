import { describe, expect, it } from 'vitest'
import {
  applyFields,
  findActive,
  isLongRunning,
  LONG_SESSION_MINUTES,
  startActive,
  validateTimes,
} from './sessions'
import { completedInRange, latestDescription, totalMinutes } from './summary'
import { fromInputValue, minutesBetween, toInputValue, toLocalDateKey } from './time'
import type { WorkSession } from './types'

// Local-time helper so the tests don't depend on the machine's timezone.
const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m)
const iso = (d: Date) => d.toISOString()

function done(startD: Date, endD: Date, description = ''): WorkSession {
  return applyFields(null, { start: iso(startD), end: iso(endD), description }, endD)
}

describe('durations', () => {
  it('counts whole minutes between displayed times', () => {
    const s = new Date(2026, 11, 14, 9, 0, 0)
    const e = new Date(2026, 11, 14, 10, 7, 59)
    expect(minutesBetween(iso(s), e)).toBe(67)
  })

  it('matches the displayed HH:MM times even when the start has seconds', () => {
    const s = new Date(2026, 11, 14, 1, 5, 37)
    const e = new Date(2026, 11, 14, 9, 5, 0)
    expect(minutesBetween(iso(s), e)).toBe(480)
  })

  it('never returns a negative duration', () => {
    expect(minutesBetween(iso(at(14, 10)), at(14, 9))).toBe(0)
  })
})

describe('applyFields', () => {
  it('derives duration and local date, and trims text', () => {
    const s = applyFields(
      null,
      { start: iso(at(14, 9)), end: iso(at(14, 11, 30)), description: '  Design  ', notes: ' ' },
      at(14, 12),
    )
    expect(s.durationMinutes).toBe(150)
    expect(s.date).toBe('2026-12-14')
    expect(s.description).toBe('Design')
    expect(s.notes).toBeUndefined()
  })

  it('keeps id and createdAt when editing', () => {
    const base = done(at(14, 9), at(14, 10))
    const edited = applyFields(
      base,
      { start: base.start, end: iso(at(14, 11)), description: 'x' },
      at(14, 12),
    )
    expect(edited.id).toBe(base.id)
    expect(edited.createdAt).toBe(base.createdAt)
    expect(edited.durationMinutes).toBe(120)
  })
})

describe('validateTimes', () => {
  const now = at(15, 12)
  const existing = done(at(15, 9), at(15, 10))

  it('accepts a clean, non-overlapping session', () => {
    const err = validateTimes({ start: iso(at(15, 10)), end: iso(at(15, 11)) }, [existing], now)
    expect(err).toBeNull()
  })

  it('rejects end before start', () => {
    const err = validateTimes({ start: iso(at(15, 11)), end: iso(at(15, 10)) }, [], now)
    expect(err?.kind).toBe('order')
  })

  it('rejects times in the future', () => {
    const err = validateTimes({ start: iso(at(15, 13)), end: iso(at(15, 14)) }, [], now)
    expect(err?.kind).toBe('future')
  })

  it('rejects sessions longer than 24 hours', () => {
    const err = validateTimes({ start: iso(at(13, 9)), end: iso(at(15, 9)) }, [], now)
    expect(err?.kind).toBe('too-long')
  })

  it('rejects overlap with another session', () => {
    const err = validateTimes({ start: iso(at(15, 9, 30)), end: iso(at(15, 11)) }, [existing], now)
    expect(err?.kind).toBe('overlap')
  })

  it('allows back-to-back sessions', () => {
    const err = validateTimes({ start: iso(at(15, 10)), end: iso(at(15, 11)) }, [existing], now)
    expect(err).toBeNull()
  })

  it('ignores the session being edited', () => {
    const err = validateTimes(
      { start: iso(at(15, 9)), end: iso(at(15, 10, 30)) },
      [existing],
      now,
      { ignoreId: existing.id },
    )
    expect(err).toBeNull()
  })

  it('treats a running session as lasting until now', () => {
    const active = startActive(at(15, 11))
    const err = validateTimes({ start: iso(at(15, 11, 30)), end: iso(at(15, 11, 45)) }, [active], now)
    expect(err?.kind).toBe('overlap')
  })

  it('flags a clock-in that lands inside an earlier session (device clock behind)', () => {
    const behind = at(15, 9, 30)
    const err = validateTimes({ start: iso(behind), end: null }, [existing], behind)
    expect(err?.kind).toBe('overlap')
  })

  it('requires an end when asked', () => {
    const err = validateTimes({ start: iso(at(15, 9)), end: null }, [], now, { requireEnd: true })
    expect(err?.kind).toBe('invalid')
  })
})

describe('active session helpers', () => {
  it('finds the single running session', () => {
    const a = startActive(at(15, 9))
    expect(findActive([done(at(14, 9), at(14, 10)), a])?.id).toBe(a.id)
    expect(findActive([done(at(14, 9), at(14, 10))])).toBeNull()
  })

  it('flags long-running sessions only at the threshold', () => {
    const a = startActive(at(15, 0))
    const justUnder = new Date(a.start)
    justUnder.setMinutes(justUnder.getMinutes() + LONG_SESSION_MINUTES - 1)
    const atLimit = new Date(a.start)
    atLimit.setMinutes(atLimit.getMinutes() + LONG_SESSION_MINUTES)
    expect(isLongRunning(a, justUnder)).toBe(false)
    expect(isLongRunning(a, atLimit)).toBe(true)
  })
})

describe('summary', () => {
  const list = [
    done(at(14, 9), at(14, 10), 'Mon work'),
    done(at(15, 9), at(15, 10, 30), 'Tue AM'),
    done(at(15, 13), at(15, 14), ''),
    startActive(at(15, 15)),
  ]

  it('counts only completed sessions in range', () => {
    const tue = completedInRange(list, '2026-12-15', '2026-12-15')
    expect(tue).toHaveLength(2)
    expect(totalMinutes(tue)).toBe(150)
  })

  it('picks the latest non-empty description', () => {
    const tue = completedInRange(list, '2026-12-15', '2026-12-15')
    expect(latestDescription(tue)).toBe('Tue AM')
  })
})

describe('input helpers', () => {
  it('round-trips a local date-time', () => {
    const d = at(15, 9, 5)
    expect(toInputValue(iso(d))).toBe('2026-12-15T09:05')
    expect(fromInputValue('2026-12-15T09:05')).toBe(iso(d))
    expect(toLocalDateKey(d)).toBe('2026-12-15')
  })

  it('rejects empty input', () => {
    expect(fromInputValue('')).toBeNull()
  })
})
