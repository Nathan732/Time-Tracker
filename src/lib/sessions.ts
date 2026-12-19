import type { WorkSession } from './types'
import {
  formatDay,
  formatTime,
  minutesBetween,
  toLocalDateKey,
} from './time'

/** A running session older than this triggers the "forgot to clock out?" warning. */
export const LONG_SESSION_MINUTES = 12 * 60
/** Hard cap that catches typos like a wrong year or AM/PM. */
export const MAX_SESSION_MINUTES = 24 * 60
/** Allowed clock drift when comparing against "now". */
const FUTURE_TOLERANCE_MS = 60_000

export interface SessionFields {
  start: string
  /** Null only for a session that is still running. */
  end: string | null
  description: string
  notes?: string
}

export type ValidationKind = 'invalid' | 'order' | 'future' | 'too-long' | 'overlap'

export interface ValidationError {
  kind: ValidationKind
  message: string
}

export const newId = (): string => crypto.randomUUID()

export function findActive(sessions: WorkSession[]): WorkSession | null {
  return sessions.find((s) => s.end === null) ?? null
}

export function isLongRunning(session: WorkSession, now: Date): boolean {
  return (
    session.end === null &&
    minutesBetween(session.start, now) >= LONG_SESSION_MINUTES
  )
}

/** A new running session starting now. */
export function startActive(now: Date): WorkSession {
  const iso = now.toISOString()
  return {
    id: newId(),
    start: iso,
    end: null,
    durationMinutes: 0,
    description: '',
    date: toLocalDateKey(now),
    createdAt: iso,
    updatedAt: iso,
  }
}

/** Build a stored session from edited fields, recomputing derived values. */
export function applyFields(
  base: WorkSession | null,
  fields: SessionFields,
  now: Date,
): WorkSession {
  const iso = now.toISOString()
  const notes = fields.notes?.trim()
  return {
    id: base?.id ?? newId(),
    start: fields.start,
    end: fields.end,
    durationMinutes: fields.end ? minutesBetween(fields.start, fields.end) : 0,
    description: fields.description.trim(),
    date: toLocalDateKey(new Date(fields.start)),
    notes: notes || undefined,
    createdAt: base?.createdAt ?? iso,
    updatedAt: iso,
  }
}

/**
 * Checks a session's times. A running session (end = null) is treated as
 * lasting until `now`, so it can't hide an overlap with an earlier session.
 */
export function validateTimes(
  fields: Pick<SessionFields, 'start' | 'end'>,
  others: WorkSession[],
  now: Date,
  opts: { ignoreId?: string; requireEnd?: boolean } = {},
): ValidationError | null {
  const start = Date.parse(fields.start)
  const end = fields.end === null ? null : Date.parse(fields.end)
  const nowMs = now.getTime()

  if (Number.isNaN(start) || (end !== null && Number.isNaN(end))) {
    return { kind: 'invalid', message: 'Please enter a valid start and end time.' }
  }
  if (end === null && opts.requireEnd) {
    return { kind: 'invalid', message: 'Please enter an end time.' }
  }
  if (start > nowMs + FUTURE_TOLERANCE_MS) {
    return { kind: 'future', message: 'The start time is in the future.' }
  }
  if (end !== null) {
    if (end <= start) {
      return { kind: 'order', message: 'The end time must be after the start time.' }
    }
    if (end > nowMs + FUTURE_TOLERANCE_MS) {
      return { kind: 'future', message: 'The end time is in the future.' }
    }
    if ((end - start) / 60_000 > MAX_SESSION_MINUTES) {
      return {
        kind: 'too-long',
        message:
          'Sessions can’t be longer than 24 hours. Check the dates and AM/PM, or split it into two sessions.',
      }
    }
  }

  const mineEnd = end ?? Math.max(start, nowMs)
  for (const o of others) {
    if (o.id === opts.ignoreId) continue
    const os = Date.parse(o.start)
    const oe = o.end === null ? nowMs : Date.parse(o.end)
    if (start < oe && os < mineEnd) {
      const range = `${formatDay(o.start)}, ${formatTime(o.start)} – ${
        o.end ? formatTime(o.end) : 'now'
      }`
      return {
        kind: 'overlap',
        message: `This overlaps another session (${range}). Adjust the times so sessions don’t overlap.`,
      }
    }
  }
  return null
}
