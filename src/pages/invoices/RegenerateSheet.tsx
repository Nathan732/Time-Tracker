import { useMemo, useState } from 'react'
import { Button } from '../../components/Button'
import { Notice } from '../../components/Notice'
import { Sheet } from '../../components/Sheet'
import { regenerateInvoice, summarizeChange } from '../../lib/invoice'
import { formatDuration, formatUsd } from '../../lib/time'
import type { Invoice } from '../../lib/types'
import { useInvoices } from '../../state/InvoicesContext'
import { useSessions } from '../../state/SessionsContext'
import { useSettings } from '../../state/SettingsContext'

function Row({ label, before, after }: { label: string; before: string; after: string }) {
  const same = before === after
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <span className="text-sm text-muted">{label}</span>
      <span className="tabular text-sm">
        {same ? (
          <span className="font-medium">{after}</span>
        ) : (
          <>
            <span className="text-muted line-through">{before}</span>
            <span className="mx-1.5 text-muted">→</span>
            <span className="font-semibold text-accent">{after}</span>
          </>
        )}
      </span>
    </div>
  )
}

/**
 * Rebuilds a draft invoice from the current timesheet. Shows exactly what would
 * change first, and only applies it when the user confirms.
 */
export function RegenerateSheet({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const { settings } = useSettings()
  const { sessions } = useSessions()
  const { invoices, update } = useInvoices()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const next = useMemo(
    () => regenerateInvoice(invoice, { settings, sessions, allInvoices: invoices, now: new Date() }),
    [invoice, settings, sessions, invoices],
  )
  const change = summarizeChange(invoice, next)
  const empty = next.lines.length === 0

  async function apply() {
    setBusy(true)
    setError(null)
    const result = await update(next)
    setBusy(false)
    if (result.ok) onClose()
    else setError(result.message)
  }

  return (
    <Sheet title="Regenerate invoice" onClose={onClose} closeOnBackdrop={false}>
      <div className="space-y-4">
        <p className="text-sm text-muted">
          This rebuilds {invoice.number} from your current timesheet and settings. The invoice number,
          dates and additional charges stay the same.
        </p>

        {empty ? (
          <Notice>
            There are no sessions left in this period, so there’s nothing to bill. You can delete this
            draft instead.
          </Notice>
        ) : !change.changed ? (
          <Notice tone="success">Nothing has changed since this invoice was created.</Notice>
        ) : (
          <div className="divide-y divide-line rounded-2xl border border-line px-4">
            <Row label="Sessions" before={String(change.sessions[0])} after={String(change.sessions[1])} />
            <Row label="Hours" before={formatDuration(change.minutes[0])} after={formatDuration(change.minutes[1])} />
            <Row label="Hourly rate" before={formatUsd(change.rateCents[0])} after={formatUsd(change.rateCents[1])} />
            <Row label="Total" before={formatUsd(change.totalCents[0])} after={formatUsd(change.totalCents[1])} />
          </div>
        )}

        {error && <Notice tone="danger">{error}</Notice>}

        <div className="flex gap-3">
          <Button className="flex-1" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="primary" className="flex-1" onClick={() => void apply()} disabled={busy || empty || !change.changed}>
            {busy ? 'Saving…' : 'Update invoice'}
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
