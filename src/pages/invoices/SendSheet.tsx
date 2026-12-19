import { useState } from 'react'
import { Button } from '../../components/Button'
import { Field, inputClass } from '../../components/Field'
import { Notice } from '../../components/Notice'
import { Sheet } from '../../components/Sheet'
import { downloadBlob, shareFile } from '../../lib/files'
import { buildEmailDraft, mailtoUrl } from '../../lib/invoiceEmail'
import { invoiceFilename } from '../../lib/invoicePdf'
import { hasPaymentDetails } from '../../lib/paymentDetails'
import type { Invoice } from '../../lib/types'
import { usePaymentDetails } from '../../state/PaymentDetailsContext'
import { useSettings } from '../../state/SettingsContext'

interface Props {
  invoice: Invoice
  /** The finished PDF, or null while it is still being built. */
  pdf: Blob | null
  onMarkSent: () => Promise<void>
  onClose: () => void
}

/**
 * Prepares an email to the client. The app never sends anything: it hands the
 * PDF (and a suggested subject and message) to the phone's share sheet or email
 * app, and the user reviews and sends it from there.
 */
export function SendSheet({ invoice, pdf, onMarkSent, onClose }: Props) {
  const { settings } = useSettings()
  const { details } = usePaymentDetails()
  const initial = buildEmailDraft(invoice, settings.client.email)

  const [to, setTo] = useState(initial.to)
  const [subject, setSubject] = useState(initial.subject)
  const [body, setBody] = useState(initial.body)
  const [phase, setPhase] = useState<'compose' | 'after'>('compose')
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const filename = invoiceFilename(invoice)

  async function onShare() {
    if (!pdf) return
    setNote(null)
    // Called straight from the tap, with the PDF already built, so the share sheet is allowed to open.
    const outcome = await shareFile(filename, pdf, { title: subject, text: body })
    if (outcome === 'shared') setPhase('after')
    else if (outcome === 'unsupported') {
      setNote(
        'This browser can’t share files directly. Use “Save PDF” and “Open email draft” below instead.',
      )
    }
  }

  function onSavePdf() {
    if (pdf) downloadBlob(filename, pdf)
    setNote('The PDF was saved. Attach it to your email, then come back here.')
  }

  function onOpenDraft() {
    setPhase('after')
    window.location.href = mailtoUrl({ to, subject, body })
  }

  async function sent() {
    setBusy(true)
    await onMarkSent()
    setBusy(false)
    onClose()
  }

  if (phase === 'after') {
    return (
      <Sheet title="Almost done" onClose={onClose} closeOnBackdrop={false}>
        <div className="space-y-4">
          <p className="text-muted">
            We’ve opened your share sheet or email app, but nothing has been sent from here.
            Sending happens in your email app, so check that your message went out.
          </p>
          <Button variant="primary" className="w-full" disabled={busy} onClick={() => void sent()}>
            {busy ? 'Saving…' : 'I sent it, mark as sent'}
          </Button>
          <Button className="w-full" disabled={busy} onClick={onClose}>
            Not sent yet
          </Button>
          <button type="button" onClick={() => setPhase('compose')} className="w-full py-1 text-sm font-semibold text-muted">
            Back to the email
          </button>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet title="Send invoice" onClose={onClose} closeOnBackdrop={false}>
      <div className="space-y-4">
        {!hasPaymentDetails(details) && (
          <Notice>
            There are no payment details on this PDF. Close this and enter them first if you want
            them included.
          </Notice>
        )}
        {!settings.client.email.trim() && !to.trim() && (
          <Notice>Add your client’s email in Settings to pre-fill the recipient.</Notice>
        )}

        <Field label="To" htmlFor="send-to">
          <input id="send-to" type="email" className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
        <Field label="Subject" htmlFor="send-subject">
          <input id="send-subject" className={inputClass} value={subject} onChange={(e) => setSubject(e.target.value)} />
        </Field>
        <Field label="Message" htmlFor="send-body">
          <textarea id="send-body" className={`${inputClass} min-h-48`} value={body} onChange={(e) => setBody(e.target.value)} />
        </Field>

        {note && <Notice>{note}</Notice>}

        <Button variant="primary" className="w-full" disabled={!pdf} onClick={() => void onShare()}>
          {pdf ? 'Share PDF with email…' : 'Preparing PDF…'}
        </Button>
        <p className="text-xs text-muted">
          Opens your share sheet. Choose Mail (or another email app) to review and send the message with
          the PDF attached. Recipient and subject are filled in where your app supports it.
        </p>

        <div className="border-t border-line pt-4">
          <p className="mb-3 text-sm font-medium">Or do it by hand</p>
          <div className="flex gap-3">
            <Button className="flex-1" disabled={!pdf} onClick={onSavePdf}>Save PDF</Button>
            <Button className="flex-1" onClick={onOpenDraft}>Open email draft</Button>
          </div>
          <p className="mt-2 text-xs text-muted">
            An email draft can’t attach files by itself, so save the PDF and attach it before you send.
          </p>
        </div>

        <button type="button" onClick={onClose} className="w-full py-1 text-sm font-semibold text-muted">
          Cancel
        </button>
      </div>
    </Sheet>
  )
}
