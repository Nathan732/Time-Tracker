import { earningsCents } from './money'
import type { Settings } from './settings'
import {
  addDays,
  fromLocalDateKey,
  startOfWeek,
  toLocalDateKey,
} from './time'
import type {
  Invoice,
  InvoiceCharge,
  InvoiceLine,
  InvoiceParty,
  InvoiceStatus,
  WorkSession,
} from './types'
import { newId } from './sessions'

/** Used on the invoice when a session has no description. */
export const DEFAULT_LINE_DESCRIPTION = 'Work session'
export const MAX_CHARGES = 5

// ---------- numbers & dates ----------

export function formatInvoiceNumber(prefix: string, sequence: number): string {
  return `${prefix}${String(sequence).padStart(4, '0')}`
}

/** Adds whole days to a YYYY-MM-DD date and returns a YYYY-MM-DD date. */
export function addDaysToKey(key: string, days: number): string {
  return toLocalDateKey(addDays(fromLocalDateKey(key), days))
}

/** "Dec 14, 2026" */
export function formatKey(key: string): string {
  return fromLocalDateKey(key).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

/** "Dec 14 - Dec 20, 2026", or "Dec 14, 2026" for a single day. */
export function formatPeriod(startKey: string, endKey: string): string {
  if (startKey === endKey) return formatKey(startKey)
  const a = fromLocalDateKey(startKey)
  const b = fromLocalDateKey(endKey)
  const short = (d: Date) =>
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return a.getFullYear() === b.getFullYear()
    ? `${short(a)} - ${short(b)}, ${b.getFullYear()}`
    : `${formatKey(startKey)} - ${formatKey(endKey)}`
}

// ---------- billing periods ----------

export type PeriodPreset = 'this-week' | 'last-week' | 'this-month' | 'last-month' | 'custom'

export interface Period {
  start: string
  end: string
}

/** Inclusive start and end dates for a preset. 'custom' returns the current week as a starting point. */
export function periodForPreset(
  preset: PeriodPreset,
  now: Date,
  weekStartsOn: 0 | 1,
): Period {
  const key = toLocalDateKey
  const weekStart = startOfWeek(now, weekStartsOn)
  switch (preset) {
    case 'last-week': {
      const s = addDays(weekStart, -7)
      return { start: key(s), end: key(addDays(s, 6)) }
    }
    case 'this-month':
      return {
        start: key(new Date(now.getFullYear(), now.getMonth(), 1)),
        end: key(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
      }
    case 'last-month':
      return {
        start: key(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
        end: key(new Date(now.getFullYear(), now.getMonth(), 0)),
      }
    default:
      return { start: key(weekStart), end: key(addDays(weekStart, 6)) }
  }
}

/** Which preset the "default billing period" setting starts on. */
export function defaultPreset(period: Settings['invoice']['billingPeriod']): PeriodPreset {
  return period === 'month' ? 'this-month' : period === 'two-weeks' ? 'custom' : 'this-week'
}

/** The two-week window ending with the current week, for the "every two weeks" setting. */
export function twoWeekPeriod(now: Date, weekStartsOn: 0 | 1): Period {
  const thisWeek = startOfWeek(now, weekStartsOn)
  return {
    start: toLocalDateKey(addDays(thisWeek, -7)),
    end: toLocalDateKey(addDays(thisWeek, 6)),
  }
}

// ---------- sessions → invoice lines ----------

/** Completed sessions that started within [start, end], earliest first. */
export function sessionsInPeriod(
  sessions: WorkSession[],
  period: Period,
): WorkSession[] {
  return sessions
    .filter((s) => s.end !== null && s.date >= period.start && s.date <= period.end)
    .sort((a, b) => a.start.localeCompare(b.start))
}

/** Session ID → the invoice number it was billed on (first match wins). */
export function invoicedSessionMap(invoices: Invoice[]): Map<string, string> {
  const map = new Map<string, string>()
  for (const inv of invoices) {
    for (const line of inv.lines) if (!map.has(line.sessionId)) map.set(line.sessionId, inv.number)
  }
  return map
}

/**
 * Each line is priced from exact minutes and rounded once to the cent, so the
 * Amount column always adds up to the subtotal shown.
 */
export function buildLines(sessions: WorkSession[], hourlyRateCents: number): InvoiceLine[] {
  return sessions.map((s) => ({
    sessionId: s.id,
    date: s.date,
    start: s.start,
    end: s.end!,
    description: s.description.trim() || DEFAULT_LINE_DESCRIPTION,
    minutes: s.durationMinutes,
    amountCents: earningsCents(s.durationMinutes, hourlyRateCents),
  }))
}

export interface Totals {
  totalMinutes: number
  subtotalCents: number
  chargesCents: number
  totalCents: number
}

export function computeTotals(lines: InvoiceLine[], charges: InvoiceCharge[]): Totals {
  const totalMinutes = lines.reduce((n, l) => n + l.minutes, 0)
  const subtotalCents = lines.reduce((n, l) => n + l.amountCents, 0)
  const chargesCents = charges.reduce((n, c) => n + c.amountCents, 0)
  return { totalMinutes, subtotalCents, chargesCents, totalCents: subtotalCents + chargesCents }
}

// ---------- building an invoice ----------

function party(source: Settings['personal'] | Settings['client'], isSender: boolean): InvoiceParty {
  return {
    name: source.name.trim(),
    business: 'businessName' in source ? source.businessName.trim() : source.company.trim(),
    email: source.email.trim(),
    phone: isSender && 'phone' in source ? source.phone.trim() : '',
    address: source.address.trim(),
  }
}

export interface DraftInput {
  settings: Settings
  /** Already filtered to the sessions that should be billed. */
  sessions: WorkSession[]
  hourlyRateCents: number
  number: string
  invoiceDate: string
  dueDate: string
  periodStart: string
  periodEnd: string
  charges: InvoiceCharge[]
  now: Date
}

/** Builds an unsaved invoice, copying everything it needs from settings and sessions. */
export function buildInvoice(input: DraftInput): Invoice {
  const lines = buildLines(input.sessions, input.hourlyRateCents)
  const charges = input.charges.map((c) => ({ label: c.label.trim(), amountCents: c.amountCents }))
  const iso = input.now.toISOString()
  return {
    id: newId(),
    number: input.number,
    status: 'draft',
    invoiceDate: input.invoiceDate,
    dueDate: input.dueDate,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    termsDays: input.settings.payment.termsDays,
    sender: party(input.settings.personal, true),
    client: party(input.settings.client, false),
    hourlyRateCents: input.hourlyRateCents,
    lines,
    charges,
    ...computeTotals(lines, charges),
    createdAt: iso,
    updatedAt: iso,
    sentAt: null,
    paidAt: null,
  }
}

// ---------- status helpers ----------

export const STATUS_LABELS: Record<InvoiceStatus, string> = {
  draft: 'Draft',
  ready: 'Ready to send',
  sent: 'Sent',
  paid: 'Paid',
}

const STATUS_RANK: Record<InvoiceStatus, number> = { draft: 0, ready: 1, sent: 2, paid: 3 }

/** The furthest-along invoice status among invoices overlapping a date range, or null if none. */
export function statusForRange(
  invoices: Invoice[],
  startKey: string,
  endKey: string,
): InvoiceStatus | null {
  let best: InvoiceStatus | null = null
  for (const inv of invoices) {
    if (inv.periodStart > endKey || inv.periodEnd < startKey) continue
    if (best === null || STATUS_RANK[inv.status] > STATUS_RANK[best]) best = inv.status
  }
  return best
}

/**
 * Sent and paid invoices are frozen: their contents (lines, totals, names)
 * must never be rewritten, only their status may move.
 */
export function isFrozen(inv: Invoice): boolean {
  return STATUS_RANK[inv.status] >= STATUS_RANK.sent
}

/** True when two versions of an invoice differ only in status and its timestamps. */
export function sameContents(a: Invoice, b: Invoice): boolean {
  const strip = (i: Invoice) => ({ ...i, status: null, sentAt: null, paidAt: null, updatedAt: null })
  return JSON.stringify(strip(a)) === JSON.stringify(strip(b))
}

/** True when a sent invoice is past its due date and not yet paid. */
export function isOverdue(inv: Invoice, todayKey: string): boolean {
  return inv.status === 'sent' && inv.dueDate < todayKey
}

/**
 * Moves an invoice to a new status, keeping the sent/paid timestamps consistent:
 * going back below "sent" forgets when it was sent, and so on. Contents never change.
 */
export function withStatus(inv: Invoice, status: InvoiceStatus, now: Date): Invoice {
  const iso = now.toISOString()
  const rank = STATUS_RANK[status]
  return {
    ...inv,
    status,
    sentAt: rank >= STATUS_RANK.sent ? (inv.sentAt ?? iso) : null,
    paidAt: status === 'paid' ? (inv.paidAt ?? iso) : null,
    updatedAt: iso,
  }
}

// ---------- changes to billed sessions ----------

export interface LineDrift {
  line: InvoiceLine
  kind: 'edited' | 'deleted'
}

/**
 * Billed sessions that no longer match what the invoice says. The invoice itself
 * never changes; this is what lets the app warn that it "may need revision".
 */
export function invoiceDrift(inv: Invoice, sessions: WorkSession[]): LineDrift[] {
  const byId = new Map(sessions.map((s) => [s.id, s]))
  const drift: LineDrift[] = []
  for (const line of inv.lines) {
    const s = byId.get(line.sessionId)
    if (!s) {
      drift.push({ line, kind: 'deleted' })
    } else if (
      s.start !== line.start ||
      s.end !== line.end ||
      s.durationMinutes !== line.minutes ||
      (s.description.trim() || DEFAULT_LINE_DESCRIPTION) !== line.description
    ) {
      drift.push({ line, kind: 'edited' })
    }
  }
  return drift
}

// ---------- regenerating a draft ----------

export interface RegenerateInput {
  settings: Settings
  sessions: WorkSession[]
  allInvoices: Invoice[]
  now: Date
}

/**
 * Rebuilds a draft / ready invoice from the current timesheet and settings,
 * keeping its number, dates, additional charges and status. Sessions that are
 * on a different invoice are left out. Refuses sent and paid invoices.
 */
export function regenerateInvoice(old: Invoice, input: RegenerateInput): Invoice {
  if (isFrozen(old)) throw new Error('Sent and paid invoices can’t be regenerated.')
  const taken = invoicedSessionMap(input.allInvoices.filter((i) => i.id !== old.id))
  const billable = sessionsInPeriod(input.sessions, { start: old.periodStart, end: old.periodEnd })
    .filter((s) => !taken.has(s.id))
  const fresh = buildInvoice({
    settings: input.settings,
    sessions: billable,
    hourlyRateCents: input.settings.payment.hourlyRateCents ?? old.hourlyRateCents,
    number: old.number,
    invoiceDate: old.invoiceDate,
    dueDate: old.dueDate,
    periodStart: old.periodStart,
    periodEnd: old.periodEnd,
    charges: old.charges,
    now: input.now,
  })
  return {
    ...fresh,
    id: old.id,
    status: old.status,
    termsDays: old.termsDays,
    createdAt: old.createdAt,
    sentAt: old.sentAt,
    paidAt: old.paidAt,
  }
}

export interface ChangeSummary {
  changed: boolean
  sessions: [number, number]
  minutes: [number, number]
  rateCents: [number, number]
  totalCents: [number, number]
}

/** What a regeneration would change, for showing before it is applied. */
export function summarizeChange(before: Invoice, after: Invoice): ChangeSummary {
  const key = (i: Invoice) =>
    JSON.stringify({ l: i.lines, c: i.charges, r: i.hourlyRateCents, s: i.sender, cl: i.client })
  return {
    changed: key(before) !== key(after),
    sessions: [before.lines.length, after.lines.length],
    minutes: [before.totalMinutes, after.totalMinutes],
    rateCents: [before.hourlyRateCents, after.hourlyRateCents],
    totalCents: [before.totalCents, after.totalCents],
  }
}

// ---------- validation (used when importing a backup) ----------

type Raw = Record<string, unknown>
const isObject = (v: unknown): v is Raw =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isDateKey = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const isIso = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1_000_000_000
const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '')

function parseParty(raw: unknown): InvoiceParty {
  const o = isObject(raw) ? raw : {}
  return {
    name: str(o.name, 100),
    business: str(o.business, 100),
    email: str(o.email, 200),
    phone: str(o.phone, 50),
    address: str(o.address, 500),
  }
}

const STATUSES: InvoiceStatus[] = ['draft', 'ready', 'sent', 'paid']

/**
 * Validates one invoice from a backup file. The stored amounts are kept as they
 * are (a sent invoice must not change) but must add up, or the file is rejected.
 * Returns the invoice, or a message describing what's wrong.
 */
export function parseInvoice(raw: unknown, n: number): Invoice | string {
  const label = `Invoice ${n}`
  if (!isObject(raw)) return `${label} isn’t in the expected format.`
  if (typeof raw.id !== 'string' || raw.id === '') return `${label} has no ID.`
  if (typeof raw.number !== 'string' || raw.number === '') return `${label} has no invoice number.`
  if (!STATUSES.includes(raw.status as InvoiceStatus)) return `${label} has an unknown status.`
  for (const f of ['invoiceDate', 'dueDate', 'periodStart', 'periodEnd'] as const) {
    if (!isDateKey(raw[f])) return `${label} has an invalid ${f}.`
  }
  if (!isCount(raw.hourlyRateCents) || !isCount(raw.termsDays)) {
    return `${label} has an invalid rate or payment terms.`
  }
  if (!Array.isArray(raw.lines) || !Array.isArray(raw.charges)) {
    return `${label} is missing its line items.`
  }

  const lines: InvoiceLine[] = []
  for (const l of raw.lines) {
    if (
      !isObject(l) || typeof l.sessionId !== 'string' || !isDateKey(l.date) ||
      !isIso(l.start) || !isIso(l.end) || !isCount(l.minutes) || !isCount(l.amountCents)
    ) {
      return `${label} has a line item that can’t be read.`
    }
    lines.push({
      sessionId: l.sessionId,
      date: l.date,
      start: l.start,
      end: l.end,
      description: str(l.description, 500),
      minutes: l.minutes,
      amountCents: l.amountCents,
    })
  }
  const charges: InvoiceCharge[] = []
  for (const c of raw.charges) {
    if (!isObject(c) || !isCount(c.amountCents)) return `${label} has an additional charge that can’t be read.`
    charges.push({ label: str(c.label, 100), amountCents: c.amountCents })
  }

  const totals = computeTotals(lines, charges)
  if (
    raw.totalMinutes !== totals.totalMinutes ||
    raw.subtotalCents !== totals.subtotalCents ||
    raw.chargesCents !== totals.chargesCents ||
    raw.totalCents !== totals.totalCents
  ) {
    return `${label}’s totals don’t add up, so it can’t be trusted.`
  }

  return {
    id: raw.id,
    number: raw.number.slice(0, 40),
    status: raw.status as InvoiceStatus,
    invoiceDate: raw.invoiceDate as string,
    dueDate: raw.dueDate as string,
    periodStart: raw.periodStart as string,
    periodEnd: raw.periodEnd as string,
    termsDays: raw.termsDays,
    sender: parseParty(raw.sender),
    client: parseParty(raw.client),
    hourlyRateCents: raw.hourlyRateCents,
    lines,
    charges,
    ...totals,
    createdAt: isIso(raw.createdAt) ? raw.createdAt : (raw.invoiceDate as string),
    updatedAt: isIso(raw.updatedAt) ? raw.updatedAt : (raw.invoiceDate as string),
    sentAt: isIso(raw.sentAt) ? raw.sentAt : null,
    paidAt: isIso(raw.paidAt) ? raw.paidAt : null,
  }
}
