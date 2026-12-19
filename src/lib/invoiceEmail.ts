import { addDaysToKey, formatKey } from './invoice'
import type { Invoice } from './types'

export interface EmailDraft {
  to: string
  subject: string
  body: string
}

/** True when the billing period is a single 7-day week. */
function isOneWeek(inv: Invoice): boolean {
  return addDaysToKey(inv.periodStart, 6) === inv.periodEnd
}

/**
 * The suggested email for sending an invoice. This is only a draft: the app
 * never sends anything, the user reviews and sends it from their own email app.
 */
export function buildEmailDraft(inv: Invoice, clientEmail: string): EmailDraft {
  const weekly = isOneWeek(inv)
  const period = `${formatKey(inv.periodStart)} to ${formatKey(inv.periodEnd)}`
  const greeting = inv.client.name.trim() ? `Hi ${inv.client.name.trim()},` : 'Hello,'
  const signoff = inv.sender.name.trim()
    ? `Best regards,\n${inv.sender.name.trim()}`
    : 'Best regards'

  return {
    to: clientEmail.trim(),
    subject: `${weekly ? 'Weekly Invoice' : 'Invoice'} - ${inv.number} - ${period}`,
    body: [
      greeting,
      '',
      `Please find attached my invoice for ${weekly ? 'the week of' : 'the period'} ${period}.`,
      '',
      'The invoice includes a breakdown of the hours worked and the associated descriptions.',
      '',
      'Thank you!',
      '',
      signoff,
    ].join('\n'),
  }
}

/**
 * A mailto: link that opens an email draft with recipient, subject and body
 * filled in. mailto: cannot attach files, so the PDF has to be attached by hand.
 */
export function mailtoUrl(draft: EmailDraft): string {
  const to = encodeURIComponent(draft.to).replace(/%40/g, '@')
  // Email bodies use CRLF line breaks.
  const body = encodeURIComponent(draft.body.replace(/\r?\n/g, '\r\n'))
  return `mailto:${to}?subject=${encodeURIComponent(draft.subject)}&body=${body}`
}
