import { describe, expect, it } from 'vitest'
import { backupFilename, buildBackup, parseBackup } from './backup'
import { buildInvoice } from './invoice'
import { billedCents, centsToInput, earningsCents, parseMoney } from './money'
import { applyFields, startActive } from './sessions'
import { DEFAULT_SETTINGS, normalizeSettings } from './settings'

const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m)
const session = (day: number, sh: number, eh: number, description = 'Work') =>
  applyFields(
    null,
    { start: at(day, sh).toISOString(), end: at(day, eh).toISOString(), description },
    at(day, eh),
  )

describe('parseMoney', () => {
  it.each([
    ['25', 2500],
    ['25.5', 2550],
    ['25.50', 2550],
    ['$1,200.5', 120050],
    [' 18.', 1800],
    ['0.99', 99],
  ])('parses %s as %d cents exactly', (input, cents) => {
    expect(parseMoney(input)).toEqual({ ok: true, cents })
  })

  it('treats empty input as "not set"', () => {
    expect(parseMoney('  ')).toEqual({ ok: true, cents: null })
  })

  it.each(['abc', '12.345', '-5', '1e3', '0', '0.00', '12..5'])('rejects %s', (input) => {
    expect(parseMoney(input).ok).toBe(false)
  })

  it('formats cents for editing', () => {
    expect(centsToInput(2550)).toBe('25.50')
    expect(centsToInput(null)).toBe('')
  })
})

describe('earningsCents', () => {
  it('is exact for whole hours', () => {
    expect(earningsCents(480, 2500)).toBe(20000)
  })

  it('rounds once to the nearest cent', () => {
    // 7 minutes at $25.00/h = 291.666... cents
    expect(earningsCents(7, 2500)).toBe(292)
    expect(earningsCents(0, 2500)).toBe(0)
  })

  it('billedCents rounds each session first, like an invoice does', () => {
    // 75 + 7 + 7 minutes at $25.50/h: 3187.5->3188, 297.5->298, 297.5->298
    expect(billedCents([75, 7, 7], 2550)).toBe(3188 + 298 + 298)
    // ...which differs by a cent from rounding the combined 89 minutes once (3782.5 -> 3783)
    expect(earningsCents(89, 2550)).toBe(3783)
    expect(billedCents([], 2550)).toBe(0)
  })
})

describe('normalizeSettings', () => {
  it('returns defaults for garbage input', () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(normalizeSettings('nope')).toEqual(DEFAULT_SETTINGS)
    expect(normalizeSettings([1, 2])).toEqual(DEFAULT_SETTINGS)
  })

  it('keeps valid values and replaces invalid ones', () => {
    const s = normalizeSettings({
      personal: { name: 'Lily' },
      payment: { hourlyRateCents: 2550, termsDays: 99 },
      invoice: { nextNumber: -4, prefix: 'LB-' },
      app: { theme: 'neon', weekStartsOn: 0 },
    })
    expect(s.personal.name).toBe('Lily')
    expect(s.payment.hourlyRateCents).toBe(2550)
    expect(s.payment.termsDays).toBe(DEFAULT_SETTINGS.payment.termsDays)
    expect(s.invoice.nextNumber).toBe(1)
    expect(s.invoice.prefix).toBe('LB-')
    expect(s.app.theme).toBe('system')
    expect(s.app.weekStartsOn).toBe(0)
  })

  it('drops unknown fields, so bank details can never be carried in', () => {
    const s = normalizeSettings({
      personal: { name: 'Lily', bankAccount: '123456789' },
      payment: { routingNumber: '021000021', accountNumber: '987654321' },
      bank: { name: 'Example Bank' },
    })
    expect(JSON.stringify(s)).not.toMatch(/123456789|021000021|987654321|Example Bank/)
    expect(Object.keys(s)).toEqual(['personal', 'client', 'payment', 'invoice', 'app'])
  })

  it('rejects a non-positive or fractional hourly rate', () => {
    expect(normalizeSettings({ payment: { hourlyRateCents: 0 } }).payment.hourlyRateCents).toBeNull()
    expect(normalizeSettings({ payment: { hourlyRateCents: 12.5 } }).payment.hourlyRateCents).toBeNull()
  })
})

describe('backup round trip', () => {
  const now = at(19, 12)
  const sessions = [session(15, 9, 11, 'A'), session(16, 10, 12, 'B'), startActive(at(19, 11))]
  const settings = normalizeSettings({ personal: { name: 'Lily' } })
  const invoice = buildInvoice({
    settings, sessions: sessions.slice(0, 2), hourlyRateCents: 2550, number: 'INV-0001',
    invoiceDate: '2026-12-18', dueDate: '2026-12-25', periodStart: '2026-12-14', periodEnd: '2026-12-20',
    charges: [{ label: 'Parking', amountCents: 500 }], now,
  })

  it('restores exactly what was exported, including invoices', () => {
    const text = JSON.stringify(buildBackup({ settings, sessions, invoices: [invoice] }, now))
    const result = parseBackup(text)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.sessions).toEqual(sessions)
    expect(result.data.settings).toEqual(settings)
    expect(result.data.invoices).toEqual([invoice])
    expect(result.exportedAt).toBe(now.toISOString())
  })

  it('still imports an older version 1 backup (no invoices)', () => {
    const v1 = JSON.stringify({ format: 'time-tracker-backup', version: 1, exportedAt: now.toISOString(), data: { settings, sessions } })
    const result = parseBackup(v1)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.invoices).toEqual([])
  })

  it('rejects an invoice whose totals were tampered with', () => {
    const bad = { ...invoice, totalCents: invoice.totalCents + 100 }
    const text = JSON.stringify(buildBackup({ settings, sessions, invoices: [bad] }, now))
    const result = parseBackup(text)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message).toMatch(/Invoice 1/)
  })

  it('rejects duplicate invoice numbers', () => {
    const other = { ...invoice, id: 'different-id' }
    const text = JSON.stringify(buildBackup({ settings, sessions, invoices: [invoice, other] }, now))
    expect(parseBackup(text).ok).toBe(false)
  })

  it('names the file by local date', () => {
    expect(backupFilename(now)).toBe('time-tracker-backup-2026-12-19.json')
  })
})

describe('parseBackup rejects bad files with a message', () => {
  const wrap = (data: unknown, extra: object = {}) =>
    JSON.stringify({ format: 'time-tracker-backup', version: 1, exportedAt: at(19, 9).toISOString(), data, ...extra })

  const good = session(15, 9, 10)

  it.each([
    ['not json', 'not json at all'],
    ['wrong format', JSON.stringify({ hello: 'world' })],
    ['array', '[]'],
    ['missing sessions', wrap({})],
    ['newer version', wrap({ sessions: [] }, { version: 99 })],
    ['no version', wrap({ sessions: [] }, { version: undefined })],
    ['session without id', wrap({ sessions: [{ ...good, id: '' }] })],
    ['bad start', wrap({ sessions: [{ ...good, start: 'tomorrow-ish' }] })],
    ['end before start', wrap({ sessions: [{ ...good, end: good.start }] })],
    ['duplicate ids', wrap({ sessions: [good, good] })],
    ['two running', wrap({ sessions: [startActive(at(18, 9)), startActive(at(19, 9))] })],
  ])('%s', (_name, text) => {
    const result = parseBackup(text)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message.length).toBeGreaterThan(10)
  })

  it('recomputes derived fields instead of trusting the file', () => {
    const tampered = { ...good, durationMinutes: 9999, date: '1999-01-01' }
    const result = parseBackup(wrap({ sessions: [tampered] }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.sessions[0].durationMinutes).toBe(60)
    expect(result.data.sessions[0].date).toBe('2026-12-15')
  })

  it('imports a backup with no settings by falling back to defaults', () => {
    const result = parseBackup(wrap({ sessions: [good] }))
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.settings).toEqual(DEFAULT_SETTINGS)
  })
})
