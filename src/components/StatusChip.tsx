import { STATUS_LABELS } from '../lib/invoice'
import type { InvoiceStatus } from '../lib/types'

const styles: Record<InvoiceStatus, string> = {
  draft: 'bg-line text-muted',
  ready: 'bg-warn-soft text-warn',
  sent: 'bg-accent-soft text-accent',
  paid: 'bg-accent text-white',
}

export function StatusChip({ status }: { status: InvoiceStatus }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${styles[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  )
}
