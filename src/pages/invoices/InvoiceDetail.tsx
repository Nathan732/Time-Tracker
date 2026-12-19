import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Card, Label } from '../../components/Card'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { InvoicePreviewPanel } from '../../components/InvoicePreviewPanel'
import { Notice } from '../../components/Notice'
import { PaymentDetailsForm } from '../../components/PaymentDetailsForm'
import { StatusChip } from '../../components/StatusChip'
import { useInvoiceArtifacts } from '../../components/useInvoiceArtifacts'
import {
  STATUS_LABELS,
  formatKey,
  formatPeriod,
  invoiceDrift,
  isFrozen,
  isOverdue,
  withStatus,
} from '../../lib/invoice'
import { exportInvoicePdf } from '../../lib/invoiceExport'
import { hasPaymentDetails } from '../../lib/paymentDetails'
import { formatDay, formatDuration, formatTime, formatUsd, toLocalDateKey } from '../../lib/time'
import type { Invoice, InvoiceStatus } from '../../lib/types'
import { useInvoices } from '../../state/InvoicesContext'
import { usePaymentDetails } from '../../state/PaymentDetailsContext'
import { useSessions } from '../../state/SessionsContext'
import { RegenerateSheet } from './RegenerateSheet'
import { SendSheet } from './SendSheet'
import { StatusSheet } from './StatusSheet'

export function InvoiceDetail() {
  const { id } = useParams()
  const { invoices, status } = useInvoices()
  const invoice = invoices.find((i) => i.id === id)

  if (status === 'loading') return <p className="text-muted">Loading…</p>
  if (!invoice) {
    return (
      <div className="space-y-4">
        <Notice>We couldn’t find that invoice. It may have been removed.</Notice>
        <Link to="/invoices" className="font-semibold text-accent">‹ Back to invoices</Link>
      </div>
    )
  }
  return <DetailView invoice={invoice} />
}

type Dialog = 'send' | 'regenerate' | 'status' | 'delete' | 'confirm-sent' | null

/** Next step in the usual flow, as a one-tap button. */
const NEXT_STEP: Partial<Record<InvoiceStatus, { to: InvoiceStatus; label: string }>> = {
  draft: { to: 'ready', label: 'Mark ready to send' },
  ready: { to: 'sent', label: 'Mark as sent' },
  sent: { to: 'paid', label: 'Mark as paid' },
}

function DetailView({ invoice }: { invoice: Invoice }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { details } = usePaymentDetails()
  const { sessions } = useSessions()
  const { update, remove } = useInvoices()
  const artifacts = useInvoiceArtifacts(invoice, details)

  const [dialog, setDialog] = useState<Dialog>(null)
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const frozen = isFrozen(invoice)
  const drift = invoiceDrift(invoice, sessions)
  const overdue = isOverdue(invoice, toLocalDateKey(new Date()))
  const next = NEXT_STEP[invoice.status]
  const justFailed = (location.state as { pdfFailed?: boolean } | null)?.pdfFailed === true

  async function changeStatus(status: InvoiceStatus) {
    const result = await update(withStatus(invoice, status, new Date()))
    setMessage(
      result.ok
        ? { tone: 'success', text: `Marked as ${STATUS_LABELS[status].toLowerCase()}.` }
        : { tone: 'danger', text: result.message },
    )
  }

  async function download() {
    setBusy(true)
    setMessage(null)
    try {
      await exportInvoicePdf(invoice, details, artifacts.blob)
    } catch {
      setMessage({ tone: 'danger', text: 'We couldn’t create the PDF. Your invoice is saved. Please try again.' })
    }
    setBusy(false)
  }

  async function confirmDelete() {
    setBusy(true)
    const result = await remove(invoice.id)
    setBusy(false)
    if (result.ok) navigate('/invoices', { replace: true })
    else {
      setDialog(null)
      setMessage({ tone: 'danger', text: result.message })
    }
  }

  return (
    <div className="space-y-4">
      <div className="px-1 pb-2 pt-2">
        <Link to="/invoices" className="text-sm font-semibold text-accent">‹ Invoices</Link>
        <div className="mt-1 flex items-center justify-between gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">{invoice.number}</h1>
          <div className="flex items-center gap-2">
            {overdue && (
              <span className="rounded-full bg-danger-soft px-3 py-1 text-xs font-semibold text-danger">Overdue</span>
            )}
            <StatusChip status={invoice.status} />
          </div>
        </div>
      </div>

      {justFailed && !message && (
        <Notice tone="danger">
          Your invoice was saved, but we couldn’t create the PDF. Tap “Get PDF” to try again.
        </Notice>
      )}
      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      {drift.length > 0 && (
        <Notice
          action={
            frozen
              ? {
                  label: 'Create a revised invoice',
                  onClick: () =>
                    navigate(`/invoices/new?start=${invoice.periodStart}&end=${invoice.periodEnd}&revises=${encodeURIComponent(invoice.number)}`),
                }
              : { label: 'Regenerate this invoice', onClick: () => setDialog('regenerate') }
          }
        >
          <span className="block font-semibold">This invoice may need revision.</span>
          <span className="mt-1 block">
            {drift.length === 1 ? '1 session' : `${drift.length} sessions`} on it{' '}
            {drift.length === 1 ? 'has' : 'have'} changed since it was created
            {frozen ? ', but this invoice is locked and still shows the original figures' : ''}:
          </span>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {drift.slice(0, 4).map((d) => (
              <li key={d.line.sessionId}>
                {formatDay(d.line.start)}, {formatTime(d.line.start)} – {formatTime(d.line.end)}
                {' '}({d.kind === 'deleted' ? 'deleted' : 'edited'})
              </li>
            ))}
            {drift.length > 4 && <li>and {drift.length - 4} more</li>}
          </ul>
        </Notice>
      )}

      <Card>
        <div className="grid grid-cols-2 gap-4">
          <Fact label="Total" value={formatUsd(invoice.totalCents)} big />
          <Fact label="Hours" value={formatDuration(invoice.totalMinutes)} big />
          <Fact label="Period" value={formatPeriod(invoice.periodStart, invoice.periodEnd)} />
          <Fact label="Due" value={formatKey(invoice.dueDate)} />
          {invoice.sentAt && <Fact label="Sent" value={formatDay(invoice.sentAt)} />}
          {invoice.paidAt && <Fact label="Paid" value={formatDay(invoice.paidAt)} />}
        </div>
        {frozen && (
          <p className="mt-4 border-t border-line pt-3 text-sm text-muted">
            This invoice is locked. Editing your timesheet won’t change it.
          </p>
        )}
      </Card>

      <Card>
        <h2 className="mb-1 text-lg font-semibold">Payment details</h2>
        <p className="mb-4 text-sm text-muted">
          {hasPaymentDetails(details)
            ? 'These are on the PDF below.'
            : 'Bank details aren’t saved, so enter them again to put them on this PDF.'}
        </p>
        <PaymentDetailsForm />
      </Card>

      <div className="space-y-3">
        <Button variant="primary" className="w-full" onClick={() => setDialog('send')} disabled={artifacts.failed}>
          Send invoice
        </Button>
        <Button className="w-full" onClick={() => void download()} disabled={busy || artifacts.failed}>
          {busy ? 'Preparing…' : 'Get PDF'}
        </Button>
      </div>

      <Card>
        <div className="flex items-center justify-between gap-3">
          <div>
            <Label>Status</Label>
            <p className="mt-1 font-semibold">{STATUS_LABELS[invoice.status]}</p>
          </div>
          {next && (
            <Button
              className="min-h-11 px-4 text-sm"
              onClick={() => (next.to === 'sent' ? setDialog('confirm-sent') : void changeStatus(next.to))}
            >
              {next.label}
            </Button>
          )}
        </div>
        <button type="button" onClick={() => setDialog('status')} className="mt-3 text-sm font-semibold text-accent">
          Change status…
        </button>
      </Card>

      {!frozen && (
        <Button className="w-full" onClick={() => setDialog('regenerate')}>
          Regenerate from timesheet
        </Button>
      )}

      <InvoicePreviewPanel artifacts={artifacts} />

      {!frozen && (
        <button type="button" onClick={() => setDialog('delete')} className="w-full py-2 text-sm font-semibold text-danger">
          Delete this invoice
        </button>
      )}

      {dialog === 'send' && (
        <SendSheet
          invoice={invoice}
          pdf={artifacts.blob}
          onMarkSent={() => changeStatus('sent')}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'regenerate' && <RegenerateSheet invoice={invoice} onClose={() => setDialog(null)} />}
      {dialog === 'status' && (
        <StatusSheet invoice={invoice} onPick={changeStatus} onClose={() => setDialog(null)} />
      )}
      {dialog === 'confirm-sent' && (
        <ConfirmDialog
          title="Mark as sent?"
          tone="primary"
          message="Only do this once you’ve actually sent it. A sent invoice is locked, so later timesheet edits won’t change it."
          confirmLabel="Mark as sent"
          onConfirm={() => {
            setDialog(null)
            void changeStatus('sent')
          }}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog === 'delete' && (
        <ConfirmDialog
          title="Delete this invoice?"
          message={`${invoice.number} will be permanently deleted, and its sessions become available to bill again. The invoice number won’t be reused.`}
          confirmLabel="Delete"
          busy={busy}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  )
}

function Fact({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div>
      <Label>{label}</Label>
      <p className={big ? 'mt-1 text-2xl font-semibold tracking-tight' : 'mt-1 text-sm font-medium'}>{value}</p>
    </div>
  )
}
