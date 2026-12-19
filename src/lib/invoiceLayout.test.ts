import { describe, expect, it } from 'vitest'
import { buildInvoice } from './invoice'
import { layoutInvoice, PAGE, pdfSafe, wrapText, type MeasureText, type Prim } from './invoiceLayout'
import { EMPTY_PAYMENT, hasPaymentDetails } from './paymentDetails'
import { applyFields } from './sessions'
import { normalizeSettings } from './settings'

// Deterministic stand-in for real font metrics: every character is 0.5em wide.
const measure: MeasureText = (text, size) => text.length * size * 0.5

const settings = normalizeSettings({
  personal: { name: 'Lily Example', businessName: 'Lily LLC', email: 'lily@example.com', address: '1 Main St\nSpringfield' },
  client: { name: 'Dominique', company: 'Acme', address: '9 Side St' },
  payment: { hourlyRateCents: 2550, termsDays: 7 },
})

function invoiceWith(count: number, description = 'Client support', charges: { label: string; amountCents: number }[] = []) {
  const sessions = Array.from({ length: count }, (_, i) => {
    const day = 14 + (i % 7)
    const start = new Date(2026, 11, day, 8 + (i % 8), 0)
    const end = new Date(2026, 11, day, 9 + (i % 8), 15)
    return applyFields(null, { start: start.toISOString(), end: end.toISOString(), description: `${description} ${i + 1}` }, end)
  })
  return buildInvoice({
    settings, sessions, hourlyRateCents: 2550, number: 'INV-0042',
    invoiceDate: '2026-12-18', dueDate: '2026-12-25', periodStart: '2026-12-14', periodEnd: '2026-12-20',
    charges, now: new Date(2026, 11, 18, 12),
  })
}

const texts = (page: Prim[]) => page.filter((p): p is Extract<Prim, { t: 'text' }> => p.t === 'text')
const allText = (pages: Prim[][]) => pages.flatMap((p) => texts(p).map((t) => t.text))

describe('pdfSafe', () => {
  it('simplifies smart punctuation', () => {
    expect(pdfSafe('It’s “done” – really…')).toBe('It\'s "done" - really...')
  })
  it('keeps accented Latin letters', () => {
    expect(pdfSafe('Café Zoë')).toBe('Café Zoë')
  })
  it('replaces unsupported characters instead of printing garbage', () => {
    expect(pdfSafe('Done ✅ 你')).toBe('Done ? ?')
  })
})

describe('wrapText', () => {
  it('wraps at word boundaries within the width', () => {
    const lines = wrapText('aaa bbb ccc ddd', 8 * 10 * 0.5, 10, false, measure) // 8 chars wide
    expect(lines).toEqual(['aaa bbb', 'ccc ddd'])
    for (const l of lines) expect(measure(l, 10, false)).toBeLessThanOrEqual(40)
  })

  it('breaks a single over-long word', () => {
    const lines = wrapText('x'.repeat(30), 50, 10, false, measure) // 10 chars wide
    expect(lines.length).toBe(3)
    for (const l of lines) expect(measure(l, 10, false)).toBeLessThanOrEqual(50)
    expect(lines.join('')).toBe('x'.repeat(30))
  })

  it('keeps blank lines from explicit newlines', () => {
    expect(wrapText('a\n\nb', 100, 10, false, measure)).toEqual(['a', '', 'b'])
  })
})

describe('layoutInvoice', () => {
  const pay = { ...EMPTY_PAYMENT, bankName: 'Example Bank', accountHolder: 'Lily Example', routingNumber: '021000021', accountNumber: '123456789', other: 'Zelle: lily@example.com' }

  it('puts the key content on a one-page invoice', () => {
    const doc = layoutInvoice(invoiceWith(3), pay, measure)
    expect(doc.pages).toHaveLength(1)
    const text = allText(doc.pages)
    for (const expected of ['INVOICE', 'INV-0042', 'Dec 18, 2026', 'Dec 25, 2026', 'Dec 14 - Dec 20, 2026',
      'Lily Example', 'Dominique', 'TOTAL DUE', 'Total hours', 'Subtotal', 'Net 7 - due Dec 25, 2026',
      'Example Bank', '021000021', '123456789', 'Page 1 of 1']) {
      expect(text).toContain(expected)
    }
  })

  it('shows the correct total due', () => {
    // 3 sessions of 1h15m at $25.50/h = $31.875 -> $31.88 each (1h15m = 75min -> 3187.5c -> 3188)
    const inv = invoiceWith(3)
    const doc = layoutInvoice(inv, pay, measure)
    expect(allText(doc.pages)).toContain('$95.64')
    expect(inv.totalCents).toBe(9564)
  })

  it('lists additional charges and includes them in the total', () => {
    const inv = invoiceWith(2, 'Work', [{ label: 'Parking', amountCents: 1500 }])
    const text = allText(layoutInvoice(inv, pay, measure).pages)
    expect(text).toContain('Parking')
    expect(text).toContain('$15.00')
  })

  it('omits payment rows that were not entered, but still shows the terms', () => {
    const text = allText(layoutInvoice(invoiceWith(2), EMPTY_PAYMENT, measure).pages)
    expect(text).toContain('Payment terms')
    expect(text).not.toContain('Bank')
    expect(text).not.toContain('Routing number')
  })

  it('spreads many line items over several pages with a repeated table header', () => {
    const doc = layoutInvoice(invoiceWith(60), pay, measure)
    expect(doc.pages.length).toBeGreaterThan(1)
    // Page 2 carries line items, so it repeats the column headings.
    expect(texts(doc.pages[1]).map((t) => t.text)).toContain('DESCRIPTION')
    doc.pages.slice(1).forEach((p) => expect(texts(p).map((t) => t.text)).toContain('continued'))
    const last = doc.pages.length
    expect(allText(doc.pages)).toContain(`Page ${last} of ${last}`)
  })

  it('fits a typical week (8 sessions) with payment details on a single page', () => {
    expect(layoutInvoice(invoiceWith(8), pay, measure).pages).toHaveLength(1)
  })

  it('never splits the totals or payment block across pages', () => {
    // Try many row counts so the block lands near a page boundary at least once.
    for (let n = 5; n <= 40; n++) {
      const doc = layoutInvoice(invoiceWith(n), pay, measure)
      const pageWith = (label: string) => doc.pages.findIndex((p) => texts(p).some((t) => t.text === label))
      const totalsPage = pageWith('Total hours')
      expect(pageWith('TOTAL DUE')).toBe(totalsPage)
      expect(pageWith('PAYMENT')).toBe(totalsPage)
      expect(pageWith('Account number')).toBe(totalsPage)
      expect(pageWith('Thank you for your business.')).toBe(totalsPage)
    }
  })

  it('keeps everything inside the page margins', () => {
    const doc = layoutInvoice(invoiceWith(30, 'A fairly long description that has to wrap onto several lines'), pay, measure)
    for (const page of doc.pages) {
      for (const p of page) {
        if (p.t === 'text') {
          expect(p.y).toBeGreaterThan(0)
          expect(p.y).toBeLessThanOrEqual(PAGE.height - 20)
          const w = measure(p.text, p.size, p.bold)
          const [left, right] = p.align === 'left' ? [p.x, p.x + w] : [p.x - w, p.x]
          expect(left).toBeGreaterThanOrEqual(PAGE.margin - 1)
          expect(right).toBeLessThanOrEqual(PAGE.width - PAGE.margin + 1)
        }
      }
    }
  })

  it('wraps long descriptions without overlapping the next row', () => {
    const doc = layoutInvoice(invoiceWith(2, 'word '.repeat(60)), pay, measure)
    const rows = texts(doc.pages[0]).filter((t) => t.x === 158 && t.size === 10)
    const ys = rows.map((t) => t.y)
    expect(ys).toEqual([...ys].sort((a, b) => a - b))
    expect(new Set(ys).size).toBe(ys.length)
  })
})

describe('payment details', () => {
  it('detects when nothing was entered', () => {
    expect(hasPaymentDetails(EMPTY_PAYMENT)).toBe(false)
    expect(hasPaymentDetails({ ...EMPTY_PAYMENT, other: ' ' })).toBe(false)
    expect(hasPaymentDetails({ ...EMPTY_PAYMENT, bankName: 'X' })).toBe(true)
  })
})
