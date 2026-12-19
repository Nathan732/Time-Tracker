import { describe, expect, it } from 'vitest'
import {
  buildInvoice,
  buildLines,
  computeTotals,
  DEFAULT_LINE_DESCRIPTION,
  addDaysToKey,
  formatInvoiceNumber,
  formatPeriod,
  invoicedSessionMap,
  parseInvoice,
  periodForPreset,
  sessionsInPeriod,
  statusForRange,
  twoWeekPeriod,
} from './invoice'
import { applyFields, startActive } from './sessions'
import { normalizeSettings } from './settings'
import type { Invoice, WorkSession } from './types'

const at = (m: number, d: number, h: number, min = 0) => new Date(2026, m - 1, d, h, min)
const session = (m: number, d: number, sh: number, eh: number, description = 'Work', emin = 0) =>
  applyFields(
    null,
    { start: at(m, d, sh).toISOString(), end: at(m, d, eh, emin).toISOString(), description },
    at(m, d, eh, emin),
  )

const settings = normalizeSettings({
  personal: { name: 'Lily Example', businessName: 'Lily LLC', email: 'lily@example.com', phone: '555-0100', address: '1 Main St' },
  client: { name: 'Dominique', company: 'Acme', email: 'd@acme.test', address: '9 Side St' },
  payment: { hourlyRateCents: 2550, termsDays: 7 },
})

function makeInvoice(sessions: WorkSession[], over: Partial<Parameters<typeof buildInvoice>[0]> = {}): Invoice {
  return buildInvoice({
    settings, sessions, hourlyRateCents: 2550, number: 'INV-0001',
    invoiceDate: '2026-12-18', dueDate: '2026-12-25', periodStart: '2026-12-14', periodEnd: '2026-12-20',
    charges: [], now: at(12, 18, 12), ...over,
  })
}

describe('numbers and dates', () => {
  it('pads invoice numbers to four digits', () => {
    expect(formatInvoiceNumber('INV-', 1)).toBe('INV-0001')
    expect(formatInvoiceNumber('LE-', 104)).toBe('LE-0104')
    expect(formatInvoiceNumber('INV-', 12345)).toBe('INV-12345')
  })

  it('adds days across month and year ends', () => {
    expect(addDaysToKey('2026-12-30', 7)).toBe('2027-01-06')
    expect(addDaysToKey('2026-02-25', 7)).toBe('2026-03-04')
    expect(addDaysToKey('2026-12-18', 0)).toBe('2026-12-18')
  })

  it('formats periods', () => {
    expect(formatPeriod('2026-12-14', '2026-12-20')).toBe('Dec 14 - Dec 20, 2026')
    expect(formatPeriod('2026-12-28', '2027-01-03')).toBe('Dec 28, 2026 - Jan 3, 2027')
    expect(formatPeriod('2026-12-14', '2026-12-14')).toBe('Dec 14, 2026')
  })
})

describe('billing periods', () => {
  const now = at(12, 19, 15) // Saturday Dec 19, 2026

  it('this and last week (Monday start)', () => {
    expect(periodForPreset('this-week', now, 1)).toEqual({ start: '2026-12-14', end: '2026-12-20' })
    expect(periodForPreset('last-week', now, 1)).toEqual({ start: '2026-12-07', end: '2026-12-13' })
  })

  it('respects Sunday week start', () => {
    expect(periodForPreset('this-week', now, 0)).toEqual({ start: '2026-12-13', end: '2026-12-19' })
  })

  it('this and last month, including year rollover', () => {
    expect(periodForPreset('this-month', now, 1)).toEqual({ start: '2026-12-01', end: '2026-12-31' })
    expect(periodForPreset('last-month', now, 1)).toEqual({ start: '2026-11-01', end: '2026-11-30' })
    expect(periodForPreset('last-month', at(1, 5, 9), 1)).toEqual({ start: '2025-12-01', end: '2025-12-31' })
  })

  it('two-week window ends with the current week', () => {
    expect(twoWeekPeriod(now, 1)).toEqual({ start: '2026-12-07', end: '2026-12-20' })
  })
})

describe('sessions and line items', () => {
  const all = [
    session(12, 14, 9, 12, 'Planning'),
    session(12, 15, 10, 11, '  '),
    session(12, 21, 9, 10, 'Next week'),
    startActive(at(12, 16, 9)),
  ]

  it('takes completed sessions in the period only, earliest first', () => {
    const picked = sessionsInPeriod(all, { start: '2026-12-14', end: '2026-12-20' })
    expect(picked.map((s) => s.description)).toEqual(['Planning', ''])
  })

  it('falls back to a neutral description', () => {
    const lines = buildLines(sessionsInPeriod(all, { start: '2026-12-14', end: '2026-12-20' }), 2550)
    expect(lines[1].description).toBe(DEFAULT_LINE_DESCRIPTION)
  })

  it('prices each line from exact minutes, rounded once', () => {
    // 7 minutes at $25.50/h = 297.5 cents -> 298
    const s = session(12, 14, 9, 9, 'Quick', 7)
    expect(buildLines([s], 2550)[0].amountCents).toBe(298)
    expect(buildLines([session(12, 14, 9, 12)], 2550)[0].amountCents).toBe(7650)
  })

  it('subtotal is the sum of the printed line amounts', () => {
    const sessions = [session(12, 14, 9, 9, 'a', 7), session(12, 15, 9, 9, 'b', 7), session(12, 16, 9, 9, 'c', 7)]
    const lines = buildLines(sessions, 2550)
    const totals = computeTotals(lines, [])
    expect(totals.subtotalCents).toBe(lines.reduce((n, l) => n + l.amountCents, 0))
    expect(totals.totalMinutes).toBe(21)
  })
})

describe('buildInvoice', () => {
  const sessions = [session(12, 14, 9, 12, 'Planning'), session(12, 15, 13, 15, 'Build', 30)]

  it('snapshots parties, rate, lines and totals', () => {
    const inv = makeInvoice(sessions, { charges: [{ label: ' Parking ', amountCents: 1500 }] })
    expect(inv.sender).toMatchObject({ name: 'Lily Example', business: 'Lily LLC', phone: '555-0100' })
    expect(inv.client).toMatchObject({ name: 'Dominique', business: 'Acme', phone: '' })
    expect(inv.status).toBe('draft')
    expect(inv.termsDays).toBe(7)
    expect(inv.totalMinutes).toBe(330)
    expect(inv.subtotalCents).toBe(7650 + 6375)
    expect(inv.chargesCents).toBe(1500)
    expect(inv.totalCents).toBe(7650 + 6375 + 1500)
    expect(inv.charges[0].label).toBe('Parking')
  })

  it('is unaffected by later edits to the source sessions', () => {
    const inv = makeInvoice(sessions)
    const before = JSON.stringify(inv)
    sessions[0].description = 'CHANGED'
    sessions[0].durationMinutes = 9999
    expect(JSON.stringify(inv)).toBe(before)
    sessions[0].description = 'Planning'
    sessions[0].durationMinutes = 180
  })
})

describe('invoice tracking', () => {
  const sessions = [session(12, 14, 9, 12), session(12, 15, 9, 10)]
  const inv = makeInvoice(sessions)

  it('maps already-invoiced sessions to their invoice number', () => {
    const map = invoicedSessionMap([inv])
    expect(map.get(sessions[0].id)).toBe('INV-0001')
    expect(map.size).toBe(2)
  })

  it('reports the furthest-along status overlapping a range', () => {
    const sent = { ...makeInvoice(sessions, { number: 'INV-0002' }), status: 'sent' as const }
    expect(statusForRange([inv, sent], '2026-12-14', '2026-12-20')).toBe('sent')
    expect(statusForRange([inv], '2026-12-21', '2026-12-27')).toBeNull()
    expect(statusForRange([], '2026-12-14', '2026-12-20')).toBeNull()
  })
})

describe('parseInvoice', () => {
  const inv = makeInvoice([session(12, 14, 9, 12, 'Planning')], { charges: [{ label: 'Fee', amountCents: 500 }] })

  it('round-trips a valid invoice unchanged', () => {
    const parsed = parseInvoice(JSON.parse(JSON.stringify(inv)), 1)
    expect(parsed).toEqual(inv)
  })

  it.each([
    ['not an object', 'x'],
    ['no id', { ...inv, id: '' }],
    ['bad status', { ...inv, status: 'weird' }],
    ['bad date', { ...inv, dueDate: 'soon' }],
    ['fractional cents', { ...inv, totalCents: 10.5 }],
    ['totals that do not add up', { ...inv, totalCents: inv.totalCents + 1 }],
    ['tampered line amount', { ...inv, lines: [{ ...inv.lines[0], amountCents: 1 }] }],
    ['missing lines', { ...inv, lines: undefined }],
  ])('rejects %s', (_name, raw) => {
    expect(typeof parseInvoice(raw, 1)).toBe('string')
  })

  it('never reads bank-like extra fields', () => {
    const withBank = { ...inv, bankAccount: '123456789', payment: { routing: '021000021' } }
    const parsed = parseInvoice(JSON.parse(JSON.stringify(withBank)), 1)
    expect(JSON.stringify(parsed)).not.toMatch(/123456789|021000021/)
  })
})
