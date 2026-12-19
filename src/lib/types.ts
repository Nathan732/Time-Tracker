/** A completed or in-progress block of work. Durations are integer minutes. */
export interface WorkSession {
  id: string
  /** ISO 8601 timestamp (UTC). */
  start: string
  /** ISO 8601 timestamp (UTC). Null while the session is still running. */
  end: string | null
  durationMinutes: number
  description: string
  /** Local calendar date the session started on, YYYY-MM-DD. */
  date: string
  notes?: string
  createdAt: string
  updatedAt: string
}

export type InvoiceStatus = 'draft' | 'ready' | 'sent' | 'paid'

/** Name and contact block, used for both sender and client on an invoice. */
export interface InvoiceParty {
  name: string
  /** Business name (sender) or company (client). */
  business: string
  email: string
  phone: string
  address: string
}

/** One billed session, frozen at invoice creation. */
export interface InvoiceLine {
  sessionId: string
  /** Local date the session started, YYYY-MM-DD. */
  date: string
  start: string
  end: string
  description: string
  minutes: number
  amountCents: number
}

export interface InvoiceCharge {
  label: string
  amountCents: number
}

/**
 * A saved invoice. Everything needed to reproduce the PDF is copied in here
 * (a snapshot), so later timesheet or settings edits never change it.
 * Bank and account details are deliberately NOT part of this record.
 */
export interface Invoice {
  id: string
  number: string
  status: InvoiceStatus
  /** All dates are local calendar dates, YYYY-MM-DD. */
  invoiceDate: string
  dueDate: string
  periodStart: string
  periodEnd: string
  termsDays: number
  sender: InvoiceParty
  client: InvoiceParty
  hourlyRateCents: number
  lines: InvoiceLine[]
  charges: InvoiceCharge[]
  totalMinutes: number
  subtotalCents: number
  chargesCents: number
  totalCents: number
  createdAt: string
  updatedAt: string
  sentAt: string | null
  paidAt: string | null
}
