import { getDb } from './db'
import { DEFAULT_SETTINGS, normalizeSettings, type Settings } from './settings'
import type { Invoice, WorkSession } from './types'

const SETTINGS_KEY = 'main'

/** Stored settings, validated and filled in with defaults for any missing field. */
export async function loadSettings(): Promise<Settings> {
  const stored = await (await getDb()).get('settings', SETTINGS_KEY)
  return stored === undefined ? DEFAULT_SETTINGS : normalizeSettings(stored)
}

export async function saveSettings(settings: Settings): Promise<void> {
  await (await getDb()).put('settings', settings, SETTINGS_KEY)
}

/**
 * Replaces all sessions, invoices and settings with the given data in ONE
 * transaction. If anything fails the transaction aborts and the existing data
 * is untouched.
 */
export async function replaceAllData(
  settings: Settings,
  sessions: WorkSession[],
  invoices: Invoice[],
): Promise<void> {
  const tx = (await getDb()).transaction(['sessions', 'invoices', 'settings'], 'readwrite')
  await tx.objectStore('sessions').clear()
  await tx.objectStore('invoices').clear()
  for (const s of sessions) await tx.objectStore('sessions').put(s)
  for (const i of invoices) await tx.objectStore('invoices').put(i)
  await tx.objectStore('settings').put(settings, SETTINGS_KEY)
  await tx.done
}

/** Deletes every session and invoice and resets settings. Used by "Clear application data". */
export async function clearAllData(): Promise<void> {
  const tx = (await getDb()).transaction(['sessions', 'invoices', 'settings'], 'readwrite')
  await tx.objectStore('sessions').clear()
  await tx.objectStore('invoices').clear()
  await tx.objectStore('settings').clear()
  await tx.done
}
