import type { WorkSession } from './types'

/** Completed sessions whose local start date is within [fromKey, toKey]. */
export function completedInRange(
  sessions: WorkSession[],
  fromKey: string,
  toKey: string,
): WorkSession[] {
  // YYYY-MM-DD keys sort correctly as plain strings.
  return sessions
    .filter((s) => s.end !== null && s.date >= fromKey && s.date <= toKey)
    .sort((a, b) => a.start.localeCompare(b.start))
}

export function totalMinutes(sessions: WorkSession[]): number {
  return sessions.reduce((sum, s) => sum + s.durationMinutes, 0)
}

/** Description of the most recent session (by start) that has one. */
export function latestDescription(sessions: WorkSession[]): string | null {
  for (let i = sessions.length - 1; i >= 0; i--) {
    if (sessions[i].description) return sessions[i].description
  }
  return null
}
