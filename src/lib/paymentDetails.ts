/**
 * Payment details typed in when creating an invoice. They are held in memory
 * only (see PaymentDetailsContext) and are never saved, exported or backed up.
 */
export interface PaymentDetails {
  bankName: string
  accountHolder: string
  routingNumber: string
  accountNumber: string
  /** Anything else, e.g. "Zelle: name@example.com". */
  other: string
}

export const EMPTY_PAYMENT: PaymentDetails = {
  bankName: '',
  accountHolder: '',
  routingNumber: '',
  accountNumber: '',
  other: '',
}

export function hasPaymentDetails(p: PaymentDetails): boolean {
  return Object.values(p).some((v) => v.trim() !== '')
}
