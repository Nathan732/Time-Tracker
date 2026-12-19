import { parseInvoice } from './invoice'
import { normalizeSettings, type Settings } from './settings'
import { minutesBetween, toLocalDateKey } from './time'
import type { Invoice, WorkSession } from './types'

export const BACKUP_FORMAT = 'time-tracker-backup'
/** v1: settings + sessions. v2 adds invoices. Older versions still import. */
export const BACKUP_VERSION = 2
/** Refuse absurdly large files before trying to parse them. */
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024

export interface BackupData {
  settings: Settings
  sessions: WorkSession[]
  invoices: Invoice[]
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  data: BackupData
}

export function buildBackup(data: BackupData, now: Date): BackupFile {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    data,
  }
}

export function backupFilename(now: Date): string {
  return `time-tracker-backup-${toLocalDateKey(now)}.json`
}

export type ParseResult =
  | { ok: true; data: BackupData; exportedAt: string | null }
  | { ok: false; message: string }

const bad = (message: string): ParseResult => ({ ok: false, message })

type Raw = Record<string, unknown>
const isObject = (v: unknown): v is Raw =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const validIso = (v: unknown): v is string =>
  typeof v === 'string' && !Number.isNaN(Date.parse(v))

/** Validates one session and rebuilds derived fields from the timestamps. */
function parseSession(raw: unknown, n: number): WorkSession | string {
  const label = `Session ${n}`
  if (!isObject(raw)) return `${label} isn’t in the expected format.`
  if (typeof raw.id !== 'string' || raw.id === '') return `${label} has no ID.`
  if (!validIso(raw.start)) return `${label} has an invalid start time.`
  if (raw.end !== null && !validIso(raw.end)) return `${label} has an invalid end time.`
  if (raw.end !== null && Date.parse(raw.end as string) <= Date.parse(raw.start)) {
    return `${label} ends before it starts.`
  }
  const description = typeof raw.description === 'string' ? raw.description.slice(0, 500) : ''
  const notes = typeof raw.notes === 'string' && raw.notes.trim() ? raw.notes.slice(0, 5000) : undefined

  return {
    id: raw.id,
    start: raw.start,
    end: raw.end as string | null,
    // Derived values are recomputed so a hand-edited file can't make them disagree.
    durationMinutes: raw.end === null ? 0 : minutesBetween(raw.start, raw.end as string),
    description: description.trim(),
    date: toLocalDateKey(new Date(raw.start)),
    notes,
    createdAt: validIso(raw.createdAt) ? raw.createdAt : raw.start,
    updatedAt: validIso(raw.updatedAt) ? raw.updatedAt : raw.start,
  }
}

/** Parses and validates backup text. Never throws; never partially accepts a file. */
export function parseBackup(json: string): ParseResult {
  let root: unknown
  try {
    root = JSON.parse(json)
  } catch {
    return bad('That file isn’t a valid backup. It may be damaged or the wrong file.')
  }
  if (!isObject(root) || root.format !== BACKUP_FORMAT) {
    return bad('That doesn’t look like a Time Tracker backup file.')
  }
  if (typeof root.version !== 'number' || root.version < 1) {
    return bad('This backup has no version number, so it can’t be read safely.')
  }
  if (root.version > BACKUP_VERSION) {
    return bad('This backup was made by a newer version of the app. Please update the app and try again.')
  }
  const data = root.data
  if (!isObject(data) || !Array.isArray(data.sessions)) {
    return bad('This backup is missing its session data.')
  }

  const sessions: WorkSession[] = []
  const ids = new Set<string>()
  for (let i = 0; i < data.sessions.length; i++) {
    const parsed = parseSession(data.sessions[i], i + 1)
    if (typeof parsed === 'string') return bad(parsed)
    if (ids.has(parsed.id)) return bad(`Session ${i + 1} is a duplicate of an earlier one.`)
    ids.add(parsed.id)
    sessions.push(parsed)
  }
  if (sessions.filter((s) => s.end === null).length > 1) {
    return bad('This backup has more than one running session, which isn’t allowed.')
  }

  // Version 1 backups predate invoices.
  const rawInvoices = data.invoices === undefined ? [] : data.invoices
  if (!Array.isArray(rawInvoices)) return bad('This backup’s invoice data is damaged.')
  const invoices: Invoice[] = []
  const invoiceIds = new Set<string>()
  const invoiceNumbers = new Set<string>()
  for (let i = 0; i < rawInvoices.length; i++) {
    const parsed = parseInvoice(rawInvoices[i], i + 1)
    if (typeof parsed === 'string') return bad(parsed)
    if (invoiceIds.has(parsed.id) || invoiceNumbers.has(parsed.number)) {
      return bad(`Invoice ${i + 1} (${parsed.number}) is a duplicate of an earlier one.`)
    }
    invoiceIds.add(parsed.id)
    invoiceNumbers.add(parsed.number)
    invoices.push(parsed)
  }

  return {
    ok: true,
    data: { settings: normalizeSettings(data.settings), sessions, invoices },
    exportedAt: validIso(root.exportedAt) ? root.exportedAt : null,
  }
}
