import { describe, expect, it } from 'vitest'
import { buildEmailDraft, mailtoUrl } from './invoiceEmail'
import {
  buildInvoice,
  invoiceDrift,
  isFrozen,
  isOverdue,
  regenerateInvoice,
  sameContents,
  summarizeChange,
  withStatus,
} from './invoice'
import { applyFields } from './sessions'
import { normalizeSettings } from './settings'
import type { Invoice, WorkSession } from './types'

const at = (m: number, d: number, h: number, min = 0) => new Date(2026, m - 1, d, h, min)
const session = (d: number, sh: number, eh: number, description = 'Work') =>
  applyFields(null, { start: at(12, d, sh).toISOString(), end: at(12, d, eh).toISOString(), description }, at(12, d, eh))

const settings = normalizeSettings({
  personal: { name: 'Lily Example', email: 'lily@example.com' },
  client: { name: 'Dominique', email: 'dominique@example.com' },
  payment: { hourlyRateCents: 2000, termsDays: 7 },
})

function invoiceFor(sessions: WorkSession[], over: Partial<Invoice> = {}): Invoice {
  return {
    ...buildInvoice({
      settings, sessions, hourlyRateCents: 2000, number: 'INV-0001',
      invoiceDate: '2026-12-18', dueDate: '2026-12-25', periodStart: '2026-12-14', periodEnd: '2026-12-20',
      charges: [], now: at(12, 18, 12),
    }),
    ...over,
  }
}

describe('status changes', () => {
  const inv = invoiceFor([session(14, 9, 11)])
  const now = at(12, 19, 10)

  it('marks sent with a timestamp and freezes the invoice', () => {
    const sent = withStatus(inv, 'sent', now)
    expect(sent.status).toBe('sent')
    expect(sent.sentAt).toBe(now.toISOString())
    expect(sent.paidAt).toBeNull()
    expect(isFrozen(sent)).toBe(true)
    expect(isFrozen(inv)).toBe(false)
    expect(isFrozen(withStatus(inv, 'ready', now))).toBe(false)
  })

  it('never changes the invoice contents', () => {
    const paid = withStatus(withStatus(inv, 'sent', now), 'paid', at(12, 20, 9))
    expect({ ...paid, status: inv.status, sentAt: null, paidAt: null, updatedAt: inv.updatedAt }).toEqual(inv)
  })

  it('sameContents ignores status fields but catches any real edit', () => {
    const sent = withStatus(inv, 'sent', now)
    expect(sameContents(inv, sent)).toBe(true)
    expect(sameContents(sent, { ...sent, totalCents: sent.totalCents + 1 })).toBe(false)
    expect(sameContents(sent, { ...sent, lines: [] })).toBe(false)
    expect(sameContents(sent, { ...sent, number: 'INV-9999' })).toBe(false)
    expect(sameContents(sent, { ...sent, sender: { ...sent.sender, name: 'Someone Else' } })).toBe(false)
  })

  it('keeps the original sent time when later marked paid', () => {
    const sent = withStatus(inv, 'sent', now)
    const paid = withStatus(sent, 'paid', at(12, 22, 9))
    expect(paid.sentAt).toBe(now.toISOString())
    expect(paid.paidAt).toBe(at(12, 22, 9).toISOString())
  })

  it('stamps both times when jumping straight to paid', () => {
    const paid = withStatus(inv, 'paid', now)
    expect(paid.sentAt).toBe(now.toISOString())
    expect(paid.paidAt).toBe(now.toISOString())
  })

  it('forgets later timestamps when moving back', () => {
    const paid = withStatus(inv, 'paid', now)
    const backToSent = withStatus(paid, 'sent', at(12, 21, 9))
    expect(backToSent.paidAt).toBeNull()
    expect(backToSent.sentAt).toBe(now.toISOString())
    const backToDraft = withStatus(backToSent, 'draft', at(12, 21, 10))
    expect(backToDraft.sentAt).toBeNull()
  })

  it('flags only sent invoices as overdue after the due date', () => {
    const sent = withStatus(inv, 'sent', now)
    expect(isOverdue(sent, '2026-12-25')).toBe(false)
    expect(isOverdue(sent, '2026-12-26')).toBe(true)
    expect(isOverdue(withStatus(inv, 'paid', now), '2027-01-30')).toBe(false)
    expect(isOverdue(inv, '2027-01-30')).toBe(false)
  })
})

describe('invoiceDrift', () => {
  const a = session(14, 9, 11, 'Planning')
  const b = session(15, 10, 12, '')
  const inv = invoiceFor([a, b])

  it('reports nothing when sessions are unchanged', () => {
    expect(invoiceDrift(inv, [a, b])).toEqual([])
  })

  it('flags an edited time, duration or description', () => {
    const edited = { ...a, end: at(12, 14, 12).toISOString(), durationMinutes: 180 }
    expect(invoiceDrift(inv, [edited, b]).map((d) => d.kind)).toEqual(['edited'])
    const renamed = { ...a, description: 'Something else' }
    expect(invoiceDrift(inv, [renamed, b])).toHaveLength(1)
  })

  it('flags a deleted session', () => {
    const drift = invoiceDrift(inv, [b])
    expect(drift).toHaveLength(1)
    expect(drift[0]).toMatchObject({ kind: 'deleted', line: { sessionId: a.id } })
  })

  it('treats an empty description as unchanged (it prints as "Work session")', () => {
    expect(invoiceDrift(inv, [a, { ...b, description: '   ' }])).toEqual([])
  })

  it('does not touch the invoice itself', () => {
    const before = JSON.stringify(inv)
    invoiceDrift(inv, [])
    expect(JSON.stringify(inv)).toBe(before)
  })
})

describe('regenerateInvoice', () => {
  const a = session(14, 9, 11, 'Planning')
  const b = session(15, 10, 12, 'Build')
  const now = at(12, 19, 10)

  it('picks up edited and newly added sessions but keeps number, id, dates and status', () => {
    const inv = withStatus(invoiceFor([a]), 'ready', now)
    const added = session(16, 9, 10, 'New work')
    const edited = { ...a, end: at(12, 14, 12).toISOString(), durationMinutes: 180 }
    const fresh = regenerateInvoice(inv, { settings, sessions: [edited, b, added], allInvoices: [inv], now })
    expect(fresh.id).toBe(inv.id)
    expect(fresh.number).toBe('INV-0001')
    expect(fresh.status).toBe('ready')
    expect(fresh.invoiceDate).toBe(inv.invoiceDate)
    expect(fresh.createdAt).toBe(inv.createdAt)
    expect(fresh.lines).toHaveLength(3)
    expect(fresh.totalMinutes).toBe(180 + 120 + 60)
  })

  it('leaves out sessions billed on a different invoice', () => {
    const inv = invoiceFor([a])
    const other = invoiceFor([b], { id: 'other', number: 'INV-0002' })
    const fresh = regenerateInvoice(inv, { settings, sessions: [a, b], allInvoices: [inv, other], now })
    expect(fresh.lines.map((l) => l.sessionId)).toEqual([a.id])
  })

  it('refuses sent and paid invoices', () => {
    const sent = withStatus(invoiceFor([a]), 'sent', now)
    expect(() => regenerateInvoice(sent, { settings, sessions: [a], allInvoices: [sent], now })).toThrow()
    const paid = withStatus(invoiceFor([a]), 'paid', now)
    expect(() => regenerateInvoice(paid, { settings, sessions: [a], allInvoices: [paid], now })).toThrow()
  })

  it('applies a new hourly rate from settings', () => {
    const inv = invoiceFor([a])
    const newSettings = normalizeSettings({ ...settings, payment: { hourlyRateCents: 3000, termsDays: 14 } })
    const fresh = regenerateInvoice(inv, { settings: newSettings, sessions: [a], allInvoices: [inv], now })
    expect(fresh.hourlyRateCents).toBe(3000)
    expect(fresh.totalCents).toBe(6000)
    expect(fresh.termsDays).toBe(inv.termsDays) // due date is kept, so the terms stay consistent
  })

  it('summarizes what would change', () => {
    const inv = invoiceFor([a])
    const same = regenerateInvoice(inv, { settings, sessions: [a], allInvoices: [inv], now })
    expect(summarizeChange(inv, same).changed).toBe(false)
    const more = regenerateInvoice(inv, { settings, sessions: [a, session(14, 13, 14)], allInvoices: [inv], now })
    const s = summarizeChange(inv, more)
    expect(s.changed).toBe(true)
    expect(s.sessions).toEqual([1, 2])
    expect(s.minutes).toEqual([120, 180])
    expect(s.totalCents).toEqual([4000, 6000])
  })
})

describe('email draft', () => {
  const inv = invoiceFor([session(14, 9, 11)])

  it('follows the suggested wording for a weekly invoice', () => {
    const d = buildEmailDraft(inv, ' dominique@example.com ')
    expect(d.to).toBe('dominique@example.com')
    expect(d.subject).toBe('Weekly Invoice - INV-0001 - Dec 14, 2026 to Dec 20, 2026')
    expect(d.body).toBe(
      [
        'Hi Dominique,',
        '',
        'Please find attached my invoice for the week of Dec 14, 2026 to Dec 20, 2026.',
        '',
        'The invoice includes a breakdown of the hours worked and the associated descriptions.',
        '',
        'Thank you!',
        '',
        'Best regards,',
        'Lily Example',
      ].join('\n'),
    )
  })

  it('does not call a longer period a week', () => {
    const month = invoiceFor([session(14, 9, 11)], { periodStart: '2026-11-01', periodEnd: '2026-11-30' })
    const d = buildEmailDraft(month, '')
    expect(d.subject.startsWith('Invoice - INV-0001')).toBe(true)
    expect(d.body).toContain('the period Nov 1, 2026 to Nov 30, 2026')
    expect(d.body).not.toContain('week of')
  })

  it('copes with missing names', () => {
    const anon = invoiceFor([session(14, 9, 11)], {
      client: { ...inv.client, name: '' },
      sender: { ...inv.sender, name: '' },
    })
    const d = buildEmailDraft(anon, '')
    expect(d.body.startsWith('Hello,')).toBe(true)
    expect(d.body.endsWith('Best regards')).toBe(true)
  })

  it('builds a mailto link with recipient, subject and body encoded', () => {
    const url = mailtoUrl(buildEmailDraft(inv, 'dominique@example.com'))
    expect(url.startsWith('mailto:dominique@example.com?subject=')).toBe(true)
    const params = new URLSearchParams(url.slice(url.indexOf('?') + 1))
    expect(params.get('subject')).toBe('Weekly Invoice - INV-0001 - Dec 14, 2026 to Dec 20, 2026')
    expect(params.get('body')).toContain('Hi Dominique,\r\n\r\nPlease find attached')
    expect(url).not.toContain(' ')
    expect(url).not.toContain('\n')
  })

  it('encodes characters that would break the link', () => {
    const tricky = invoiceFor([session(14, 9, 11)], { number: 'INV-1&2=3?' })
    const params = new URLSearchParams(mailtoUrl(buildEmailDraft(tricky, 'a@b.co')).split('?')[1])
    expect(params.get('subject')).toContain('INV-1&2=3?')
  })
})
