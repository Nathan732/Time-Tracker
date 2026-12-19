import { getDb } from './db'
import type { WorkSession } from './types'

export class ActiveSessionExistsError extends Error {
  constructor() {
    super('A session is already running')
  }
}

export async function listSessions(): Promise<WorkSession[]> {
  return (await getDb()).getAll('sessions')
}

export async function putSession(session: WorkSession): Promise<void> {
  await (await getDb()).put('sessions', session)
}

export async function deleteSessionById(id: string): Promise<void> {
  await (await getDb()).delete('sessions', id)
}

/**
 * Adds a running session, refusing if one already exists. The check and the
 * write share one transaction, so two quick taps can't create two active sessions.
 */
export async function insertActiveSession(session: WorkSession): Promise<void> {
  const tx = (await getDb()).transaction('sessions', 'readwrite')
  const existing = await tx.store.getAll()
  // Nothing has been written yet, so throwing here just lets the empty
  // transaction finish; no abort (and no unhandled rejection) needed.
  if (existing.some((s) => s.end === null)) throw new ActiveSessionExistsError()
  await tx.store.add(session)
  await tx.done
}
