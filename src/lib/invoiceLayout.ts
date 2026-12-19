import { formatKey, formatPeriod } from './invoice'
import { formatUsd, fromLocalDateKey } from './time'
import { paymentTermsLabel } from './settings'
import type { PaymentDetails } from './paymentDetails'
import type { Invoice, InvoiceParty } from './types'

/**
 * Invoice layout, independent of any PDF library. It produces positioned text,
 * lines and boxes. The PDF writer and the on-screen preview both draw from this
 * same output, so the preview matches the PDF.
 */

export const PAGE = { width: 612, height: 792, margin: 48 } // US Letter, in points

export type RGB = readonly [number, number, number]

export type Prim =
  | { t: 'text'; x: number; y: number; text: string; size: number; bold: boolean; color: RGB; align: 'left' | 'right' }
  | { t: 'rect'; x: number; y: number; w: number; h: number; fill: RGB; radius: number }
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; color: RGB; width: number }

export interface LaidOutDoc {
  width: number
  height: number
  pages: Prim[][]
}

/** Measures text width in points. Implemented with jsPDF's font metrics. */
export type MeasureText = (text: string, size: number, bold: boolean) => number

const C = {
  ink: [28, 25, 23] as RGB,
  muted: [120, 113, 108] as RGB,
  line: [231, 229, 228] as RGB,
  headerBg: [245, 245, 244] as RGB,
  accent: [21, 128, 61] as RGB,
  accentSoft: [220, 252, 231] as RGB,
}

/**
 * The PDF uses the built-in Helvetica font, which covers Latin characters only.
 * Smart punctuation is simplified and anything else becomes "?" instead of
 * printing as garbage.
 */
export function pdfSafe(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\r\t\f\v]+/g, ' ')
    // Keep newlines, printable ASCII, and Latin-1 (accented letters etc.).
    .replace(/[^\n\u0020-\u007E\u00A0-\u00FF]/g, '?')
}

/** Word-wraps to a width, breaking over-long words so nothing runs off the page. */
export function wrapText(
  text: string,
  maxWidth: number,
  size: number,
  bold: boolean,
  measure: MeasureText,
): string[] {
  const out: string[] = []
  for (const paragraph of pdfSafe(text).split('\n')) {
    const words = paragraph.split(/ +/).filter(Boolean)
    if (words.length === 0) {
      out.push('')
      continue
    }
    let line = ''
    for (let word of words) {
      // Break a word that can't fit on a line by itself.
      while (measure(word, size, bold) > maxWidth && word.length > 1) {
        if (line) {
          out.push(line)
          line = ''
        }
        let n = word.length - 1
        while (n > 1 && measure(word.slice(0, n), size, bold) > maxWidth) n--
        out.push(word.slice(0, n))
        word = word.slice(n)
      }
      const candidate = line ? `${line} ${word}` : word
      if (line && measure(candidate, size, bold) > maxWidth) {
        out.push(line)
        line = word
      } else {
        line = candidate
      }
    }
    out.push(line)
  }
  return out
}

function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

/** "Mon, Dec 14" */
function shortDay(key: string): string {
  return fromLocalDateKey(key).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

const hours = (minutes: number) => (minutes / 60).toFixed(2)

export function layoutInvoice(
  inv: Invoice,
  pay: PaymentDetails,
  measure: MeasureText,
): LaidOutDoc {
  const { width: W, height: H, margin: M } = PAGE
  const contentW = W - 2 * M
  const bottom = H - 52 // keep clear of the footer
  const pages: Prim[][] = [[]]
  let y = 0

  const push = (p: Prim) => pages[pages.length - 1].push(p)
  const text = (
    x: number,
    baseline: number,
    s: string,
    size: number,
    o: { bold?: boolean; color?: RGB; align?: 'left' | 'right' } = {},
  ) =>
    push({
      t: 'text', x, y: baseline, text: pdfSafe(s), size,
      bold: o.bold ?? false, color: o.color ?? C.ink, align: o.align ?? 'left',
    })
  const rect = (x: number, ry: number, w: number, h: number, fill: RGB, radius = 0) =>
    push({ t: 'rect', x, y: ry, w, h, fill, radius })
  const rule = (ry: number, color: RGB = C.line, width = 0.6) =>
    push({ t: 'line', x1: M, y1: ry, x2: W - M, y2: ry, color, width })

  // Table columns
  const dateX = M + 10
  const descX = 158
  const descW = 210
  const hoursR = 412
  const rateR = 484
  const amountR = W - M - 10

  function tableHeader(top: number) {
    rect(M, top, contentW, 22, C.headerBg, 4)
    const base = top + 14.5
    const label = (s: string, x: number, align: 'left' | 'right' = 'left') =>
      text(x, base, s, 8, { bold: true, color: C.muted, align })
    label('DATE', dateX)
    label('DESCRIPTION', descX)
    label('HOURS', hoursR, 'right')
    label('RATE', rateR, 'right')
    label('AMOUNT', amountR, 'right')
  }

  function newPage(withTableHeader: boolean) {
    pages.push([])
    text(M, 60, `Invoice ${inv.number}`, 11, { bold: true })
    text(W - M, 60, 'continued', 9, { color: C.muted, align: 'right' })
    y = 84
    if (withTableHeader) {
      tableHeader(y)
      y += 22
    }
  }

  // ---------- header ----------
  rect(M, 40, 36, 4, C.accent, 2)
  text(M, 84, 'INVOICE', 28, { bold: true })

  const metaLabelX = 360
  const meta: [string, string][] = [
    ['Invoice no.', inv.number],
    ['Invoice date', formatKey(inv.invoiceDate)],
    ['Due date', formatKey(inv.dueDate)],
    ['Billing period', formatPeriod(inv.periodStart, inv.periodEnd)],
  ]
  meta.forEach(([label, value], i) => {
    const base = 62 + i * 16
    text(metaLabelX, base, label, 9, { color: C.muted })
    text(W - M, base, value, 10, { bold: true, align: 'right' })
  })

  // ---------- from / bill to ----------
  const partyTop = 138
  const colW = 234
  const rightColX = W - M - colW

  function partyLines(p: InvoiceParty): { s: string; bold: boolean }[] {
    const rows: { s: string; bold: boolean }[] = []
    if (p.name) rows.push({ s: p.name, bold: true })
    if (p.business) rows.push({ s: p.business, bold: false })
    for (const l of wrapText(p.address, colW, 10, false, measure)) if (l) rows.push({ s: l, bold: false })
    if (p.email) rows.push({ s: p.email, bold: false })
    if (p.phone) rows.push({ s: p.phone, bold: false })
    return rows
  }

  const drawParty = (label: string, p: InvoiceParty, x: number) => {
    text(x, partyTop, label, 8, { bold: true, color: C.accent })
    const rows = partyLines(p)
    rows.forEach((r, i) =>
      text(x, partyTop + 18 + i * 14, r.s, r.bold ? 11 : 10, {
        bold: r.bold,
        color: r.bold ? C.ink : C.muted,
      }),
    )
    return partyTop + 18 + Math.max(rows.length - 1, 0) * 14
  }
  const fromEnd = drawParty('FROM', inv.sender, M)
  const toEnd = drawParty('BILL TO', inv.client, rightColX)

  y = Math.max(fromEnd, toEnd) + 28
  tableHeader(y)
  y += 22

  // ---------- line items ----------
  for (const line of inv.lines) {
    const descLines = wrapText(line.description, descW, 10, false, measure)
    const contentH = Math.max(22, descLines.length * 13 - 1)
    const rowH = contentH + 16
    if (y + rowH > bottom) newPage(true)

    const base = y + 17
    text(dateX, base, shortDay(line.date), 10)
    text(dateX, base + 11, `${formatClock(line.start)} - ${formatClock(line.end)}`, 8, { color: C.muted })
    descLines.forEach((l, i) => text(descX, base + i * 13, l, 10))
    text(hoursR, base, hours(line.minutes), 10, { align: 'right' })
    text(rateR, base, formatUsd(inv.hourlyRateCents), 10, { align: 'right' })
    text(amountR, base, formatUsd(line.amountCents), 10, { align: 'right' })
    y += rowH
    rule(y)
  }

  // ---------- totals (right) and payment details (left), side by side ----------
  const totalsX = 340
  const payW = 270
  const labelW = 96

  const totalRows: [string, string][] = [
    ['Total hours', hours(inv.totalMinutes)],
    ['Hourly rate', formatUsd(inv.hourlyRateCents)],
    ['Subtotal', formatUsd(inv.subtotalCents)],
    ...inv.charges.map((c): [string, string] => [c.label || 'Additional charge', formatUsd(c.amountCents)]),
  ]
  const totalsH = 10 + totalRows.length * 16 + 2 + 42

  const payRows: [string, string[]][] = [
    ['Payment terms', [`${paymentTermsLabel(inv.termsDays)} - due ${formatKey(inv.dueDate)}`]],
  ]
  const addPay = (label: string, value: string) => {
    if (value.trim()) payRows.push([label, wrapText(value, payW - labelW, 10, false, measure)])
  }
  addPay('Bank', pay.bankName)
  addPay('Account holder', pay.accountHolder)
  addPay('Routing number', pay.routingNumber)
  addPay('Account number', pay.accountNumber)
  addPay('Other instructions', pay.other)
  const payH = 28 + payRows.reduce((n, [, ls]) => n + ls.length * 13 + 3, 0)

  // Totals and payment details always stay together on one page.
  const blockH = 14 + Math.max(totalsH, payH) + 24
  if (y + blockH > bottom) newPage(false)
  const top = y + 14

  totalRows.forEach(([label, value], i) => {
    const base = top + 10 + i * 16
    text(totalsX, base, label, 10, { color: C.muted })
    text(amountR, base, value, 10, { align: 'right' })
  })
  const boxY = top + 10 + totalRows.length * 16 + 2
  rect(totalsX - 10, boxY, W - M - totalsX + 10, 42, C.accentSoft, 8)
  text(totalsX + 4, boxY + 25, 'TOTAL DUE', 9, { bold: true, color: C.accent })
  text(amountR, boxY + 28, formatUsd(inv.totalCents), 18, { bold: true, color: C.accent, align: 'right' })

  text(M, top + 10, 'PAYMENT', 8, { bold: true, color: C.accent })
  push({ t: 'line', x1: M, y1: top + 16, x2: M + payW, y2: top + 16, color: C.line, width: 0.6 })
  let py = top + 28
  for (const [label, ls] of payRows) {
    text(M, py, label, 10, { color: C.muted })
    ls.forEach((l, i) => text(M + labelW, py + i * 13, l, 10))
    py += ls.length * 13 + 3
  }

  text(M, top + Math.max(totalsH, payH) + 14, 'Thank you for your business.', 10, { color: C.muted })

  // ---------- footers ----------
  pages.forEach((p, i) => {
    p.push({ t: 'text', x: M, y: H - 30, text: inv.number, size: 8, bold: false, color: C.muted, align: 'left' })
    p.push({ t: 'text', x: W - M, y: H - 30, text: `Page ${i + 1} of ${pages.length}`, size: 8, bold: false, color: C.muted, align: 'right' })
  })

  return { width: W, height: H, pages }
}
