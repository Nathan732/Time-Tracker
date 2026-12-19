/**
 * App settings. Deliberately contains NO bank or account details: those are
 * typed in when an invoice is created and are never saved, exported or backed up.
 */
export type Theme = 'system' | 'light' | 'dark'
export type BillingPeriod = 'week' | 'two-weeks' | 'month'

export const PAYMENT_TERMS_DAYS = [0, 7, 14, 30] as const
export const BILLING_PERIODS: BillingPeriod[] = ['week', 'two-weeks', 'month']

export interface Settings {
  personal: {
    name: string
    businessName: string
    email: string
    phone: string
    address: string
  }
  client: {
    name: string
    company: string
    email: string
    address: string
  }
  payment: {
    /** Null until the user sets a rate. */
    hourlyRateCents: number | null
    /** Days until an invoice is due. 0 means due on receipt. */
    termsDays: number
  }
  invoice: {
    prefix: string
    /** The number the next new invoice will get. */
    nextNumber: number
    billingPeriod: BillingPeriod
  }
  app: {
    theme: Theme
    weekStartsOn: 0 | 1
    defaultDescription: string
    /** ISO timestamp of the last data export, if any. */
    lastBackupAt: string | null
    /** Show the "time to send your invoice" reminder in the app. */
    reminderEnabled: boolean
    /** Day of the week for the reminder: 0 = Sunday ... 5 = Friday. */
    reminderDay: number
    /** Local time the reminder starts showing, "HH:MM" (24-hour). */
    reminderTime: string
  }
}

export const DEFAULT_SETTINGS: Settings = {
  personal: { name: '', businessName: '', email: '', phone: '', address: '' },
  client: { name: 'Dominique', company: '', email: '', address: '' },
  payment: { hourlyRateCents: null, termsDays: 7 },
  invoice: { prefix: 'INV-', nextNumber: 1, billingPeriod: 'week' },
  app: {
    theme: 'system',
    weekStartsOn: 1,
    defaultDescription: '',
    lastBackupAt: null,
    reminderEnabled: true,
    reminderDay: 5,
    reminderTime: '16:00',
  },
}

export function paymentTermsLabel(days: number): string {
  return days === 0 ? 'Due on receipt' : `Net ${days}`
}

type Raw = Record<string, unknown>

const asObject = (v: unknown): Raw =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Raw) : {}

const text = (v: unknown, fallback: string, max = 500): string =>
  typeof v === 'string' ? v.slice(0, max) : fallback

function intIn(v: unknown, fallback: number, min: number, max: number): number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
    ? v
    : fallback
}

function oneOf<T>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback
}

/**
 * Builds a valid Settings from anything (a stored record, an imported file).
 * Only known fields are read: unknown keys are dropped and bad values fall
 * back to defaults, so a malformed or hostile file can't corrupt the app.
 */
export function normalizeSettings(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS
  const root = asObject(raw)
  const personal = asObject(root.personal)
  const client = asObject(root.client)
  const payment = asObject(root.payment)
  const invoice = asObject(root.invoice)
  const app = asObject(root.app)

  const lastBackup = app.lastBackupAt
  const rate = payment.hourlyRateCents
  return {
    personal: {
      name: text(personal.name, d.personal.name, 100),
      businessName: text(personal.businessName, d.personal.businessName, 100),
      email: text(personal.email, d.personal.email, 200),
      phone: text(personal.phone, d.personal.phone, 50),
      address: text(personal.address, d.personal.address),
    },
    client: {
      name: text(client.name, d.client.name, 100),
      company: text(client.company, d.client.company, 100),
      email: text(client.email, d.client.email, 200),
      address: text(client.address, d.client.address),
    },
    payment: {
      hourlyRateCents:
        typeof rate === 'number' && Number.isInteger(rate) && rate > 0 && rate <= 100_000_000
          ? rate
          : null,
      termsDays: oneOf(payment.termsDays, PAYMENT_TERMS_DAYS, d.payment.termsDays),
    },
    invoice: {
      prefix: text(invoice.prefix, d.invoice.prefix, 20),
      nextNumber: intIn(invoice.nextNumber, d.invoice.nextNumber, 1, 999_999),
      billingPeriod: oneOf(invoice.billingPeriod, BILLING_PERIODS, d.invoice.billingPeriod),
    },
    app: {
      theme: oneOf<Theme>(app.theme, ['system', 'light', 'dark'], d.app.theme),
      weekStartsOn: oneOf<0 | 1>(app.weekStartsOn, [0, 1], d.app.weekStartsOn),
      defaultDescription: text(app.defaultDescription, d.app.defaultDescription, 200),
      lastBackupAt:
        typeof lastBackup === 'string' && !Number.isNaN(Date.parse(lastBackup))
          ? lastBackup
          : null,
      reminderEnabled: typeof app.reminderEnabled === 'boolean' ? app.reminderEnabled : d.app.reminderEnabled,
      reminderDay: intIn(app.reminderDay, d.app.reminderDay, 0, 6),
      reminderTime:
        typeof app.reminderTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(app.reminderTime)
          ? app.reminderTime
          : d.app.reminderTime,
    },
  }
}
