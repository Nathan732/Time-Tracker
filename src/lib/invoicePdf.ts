import { layoutInvoice, PAGE, type LaidOutDoc, type MeasureText } from './invoiceLayout'
import type { PaymentDetails } from './paymentDetails'
import type { Invoice } from './types'

/** jsPDF is large, so it's only loaded when an invoice is actually previewed or exported. */
async function loadJsPdf() {
  const { jsPDF } = await import('jspdf')
  return jsPDF
}

type JsPdfCtor = Awaited<ReturnType<typeof loadJsPdf>>

function newDoc(JsPdf: JsPdfCtor) {
  return new JsPdf({ unit: 'pt', format: [PAGE.width, PAGE.height], compress: true })
}

/** Lays out the invoice using jsPDF's own font metrics, so wrapping matches the PDF exactly. */
export async function layoutForInvoice(inv: Invoice, pay: PaymentDetails): Promise<LaidOutDoc> {
  const JsPdf = await loadJsPdf()
  const doc = newDoc(JsPdf)
  const measure: MeasureText = (text, size, bold) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    return doc.getTextWidth(text)
  }
  return layoutInvoice(inv, pay, measure)
}

/** Draws a laid-out invoice into a PDF file. */
export async function renderPdf(laid: LaidOutDoc, inv: Invoice): Promise<Blob> {
  const JsPdf = await loadJsPdf()
  const pdf = newDoc(JsPdf)

  laid.pages.forEach((prims, pageIndex) => {
    if (pageIndex > 0) pdf.addPage([PAGE.width, PAGE.height])
    for (const p of prims) {
      if (p.t === 'rect') {
        pdf.setFillColor(p.fill[0], p.fill[1], p.fill[2])
        if (p.radius > 0) pdf.roundedRect(p.x, p.y, p.w, p.h, p.radius, p.radius, 'F')
        else pdf.rect(p.x, p.y, p.w, p.h, 'F')
      } else if (p.t === 'line') {
        pdf.setDrawColor(p.color[0], p.color[1], p.color[2])
        pdf.setLineWidth(p.width)
        pdf.line(p.x1, p.y1, p.x2, p.y2)
      } else {
        pdf.setFont('helvetica', p.bold ? 'bold' : 'normal')
        pdf.setFontSize(p.size)
        pdf.setTextColor(p.color[0], p.color[1], p.color[2])
        pdf.text(p.text, p.x, p.y, { align: p.align })
      }
    }
  })

  pdf.setProperties({
    title: `Invoice ${inv.number}`,
    subject: `Invoice ${inv.number}`,
    author: inv.sender.name || undefined,
    creator: 'Time Tracker',
  })
  return pdf.output('blob')
}

/** Builds the invoice PDF. Throws if layout or PDF generation fails. */
export async function buildInvoicePdf(inv: Invoice, pay: PaymentDetails): Promise<Blob> {
  const laid = await layoutForInvoice(inv, pay)
  return renderPdf(laid, inv)
}

export function invoiceFilename(inv: Invoice): string {
  return `${inv.number.replace(/[^A-Za-z0-9._-]+/g, '-')}.pdf`
}
