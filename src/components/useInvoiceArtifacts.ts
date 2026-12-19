import { useEffect, useState } from 'react'
import { buildInvoicePdf, layoutForInvoice } from '../lib/invoicePdf'
import type { LaidOutDoc } from '../lib/invoiceLayout'
import type { PaymentDetails } from '../lib/paymentDetails'
import type { Invoice } from '../lib/types'

export interface InvoiceArtifacts {
  /** The laid-out pages for the on-screen preview. Null while building. */
  laid: LaidOutDoc | null
  /** The finished PDF file. Null while building. Ready before the user taps download, so sharing stays inside the tap. */
  blob: Blob | null
  failed: boolean
}

/** Builds the preview layout and the PDF for an invoice, rebuilding when the inputs change. */
export function useInvoiceArtifacts(invoice: Invoice, payment: PaymentDetails): InvoiceArtifacts {
  const [state, setState] = useState<InvoiceArtifacts>({ laid: null, blob: null, failed: false })

  useEffect(() => {
    let cancelled = false
    setState((s) => ({ ...s, failed: false }))
    ;(async () => {
      try {
        const laid = await layoutForInvoice(invoice, payment)
        if (cancelled) return
        setState({ laid, blob: null, failed: false })
        const blob = await buildInvoicePdf(invoice, payment)
        if (!cancelled) setState({ laid, blob, failed: false })
      } catch {
        if (!cancelled) setState({ laid: null, blob: null, failed: true })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [invoice, payment])

  return state
}
