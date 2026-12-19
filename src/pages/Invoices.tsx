import { Link } from 'react-router-dom'
import { Card, Label } from '../components/Card'
import { PageHeader } from '../components/PageHeader'
import { Notice } from '../components/Notice'
import { StatusChip } from '../components/StatusChip'
import { formatKey, formatPeriod, invoiceDrift, isOverdue } from '../lib/invoice'
import { formatDuration, formatUsd, toLocalDateKey } from '../lib/time'
import { useInvoices } from '../state/InvoicesContext'
import { useSessions } from '../state/SessionsContext'
import { useSettings } from '../state/SettingsContext'
import { unbilledWeeks } from '../lib/reminders'
import { UnbilledWeeks } from './home/UnbilledWeeks'

export function Invoices() {
  const { invoices, status, reload } = useInvoices()
  const { sessions } = useSessions()
  const todayKey = toLocalDateKey(new Date())
  const newestFirst = [...invoices].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const awaiting = invoices.filter((i) => i.status === 'sent')
  const awaitingCents = awaiting.reduce((n, i) => n + i.totalCents, 0)
  const { settings } = useSettings()
  const earlierUnbilled = unbilledWeeks(sessions, invoices, settings.app.weekStartsOn, new Date())

  return (
    <div className="space-y-4">
      <PageHeader title="Invoices" subtitle="Create and review your invoices" />

      <Link
        to="/invoices/new"
        className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-accent text-base font-semibold text-white transition hover:bg-accent-strong active:scale-[0.98]"
      >
        New invoice
      </Link>

      {status === 'error' && (
        <Notice tone="danger" action={{ label: 'Try again', onClick: () => void reload() }}>
          We couldn’t open your saved invoices. Nothing has been deleted.
        </Notice>
      )}

      <UnbilledWeeks weeks={earlierUnbilled} />

      {awaiting.length > 0 && (
        <Card>
          <Label>Waiting to be paid</Label>
          <p className="mt-1 text-2xl font-semibold tracking-tight">{formatUsd(awaitingCents)}</p>
          <p className="text-sm text-muted">
            {awaiting.length} {awaiting.length === 1 ? 'invoice' : 'invoices'} sent
          </p>
        </Card>
      )}

      {status === 'ready' && newestFirst.length === 0 && (
        <Card>
          <p className="font-medium">No invoices yet</p>
          <p className="mt-1 text-sm text-muted">
            When you create one it will show up here, so you can find it again later.
          </p>
        </Card>
      )}

      {newestFirst.map((inv) => {
        const needsReview = invoiceDrift(inv, sessions).length > 0
        const overdue = isOverdue(inv, todayKey)
        return (
          <Link key={inv.id} to={`/invoices/${inv.id}`} className="block">
            <Card className="transition active:scale-[0.99]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold">{inv.number}</p>
                  <p className="text-sm text-muted">{formatPeriod(inv.periodStart, inv.periodEnd)}</p>
                  <p className="text-xs text-muted">Invoiced {formatKey(inv.invoiceDate)}</p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <StatusChip status={inv.status} />
                  {overdue && (
                    <span className="rounded-full bg-danger-soft px-3 py-1 text-xs font-semibold text-danger">Overdue</span>
                  )}
                  {needsReview && (
                    <span className="rounded-full bg-warn-soft px-3 py-1 text-xs font-semibold text-warn">Needs review</span>
                  )}
                </div>
              </div>
              <div className="mt-4 flex items-end justify-between border-t border-line pt-3">
                <p className="text-sm text-muted">{formatDuration(inv.totalMinutes)}</p>
                <p className="tabular text-xl font-semibold">{formatUsd(inv.totalCents)}</p>
              </div>
            </Card>
          </Link>
        )
      })}
    </div>
  )
}
