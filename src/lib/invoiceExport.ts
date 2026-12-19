import { buildInvoicePdf, invoiceFilename } from './invoicePdf'
import { saveFile, type SaveOutcome } from './files'
import type { PaymentDetails } from './paymentDetails'
import type { Invoice } from './types'

/**
 * Hands the invoice PDF to the user (share sheet on phones, download elsewhere).
 * Pass the already-built `prebuilt` file when there is one, so nothing slow
 * happens between the tap and the share sheet opening. Throws if the PDF can't be built.
 */
export async function exportInvoicePdf(
  invoice: Invoice,
  payment: PaymentDetails,
  prebuilt: Blob | null,
): Promise<SaveOutcome> {
  const blob = prebuilt ?? (await buildInvoicePdf(invoice, payment))
  return saveFile(invoiceFilename(invoice), blob)
}
