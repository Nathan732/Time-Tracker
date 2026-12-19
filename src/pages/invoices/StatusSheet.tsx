import { useState } from 'react'
import { Button } from '../../components/Button'
import { Notice } from '../../components/Notice'
import { Sheet } from '../../components/Sheet'
import { STATUS_LABELS } from '../../lib/invoice'
import type { Invoice, InvoiceStatus } from '../../lib/types'

const ORDER: InvoiceStatus[] = ['draft', 'ready', 'sent', 'paid']

const DESCRIPTIONS: Record<InvoiceStatus, string> = {
  draft: 'Still being prepared. Can be regenerated or deleted.',
  ready: 'Reviewed and waiting to be sent. Can still be regenerated.',
  sent: 'Sent to your client. The contents are now locked.',
  paid: 'Payment received. The contents are locked.',
}

/** Pick any status. Moving a sent or paid invoice back unlocks it, so that asks for care. */
export function StatusSheet({
  invoice,
  onPick,
  onClose,
}: {
  invoice: Invoice
  onPick: (status: InvoiceStatus) => Promise<void>
  onClose: () => void
}) {
  const [selected, setSelected] = useState<InvoiceStatus>(invoice.status)
  const [busy, setBusy] = useState(false)

  const unlocking =
    ORDER.indexOf(invoice.status) >= 2 && ORDER.indexOf(selected) < 2

  async function save() {
    setBusy(true)
    await onPick(selected)
    setBusy(false)
    onClose()
  }

  return (
    <Sheet title="Invoice status" onClose={onClose} closeOnBackdrop={false}>
      <div className="space-y-3" role="radiogroup" aria-label="Invoice status">
        {ORDER.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={selected === s}
            onClick={() => setSelected(s)}
            className={`w-full rounded-2xl border px-4 py-3 text-left transition active:scale-[0.99] ${
              selected === s ? 'border-accent bg-accent-soft' : 'border-line'
            }`}
          >
            <p className="font-semibold">{STATUS_LABELS[s]}</p>
            <p className="text-sm text-muted">{DESCRIPTIONS[s]}</p>
          </button>
        ))}

        {unlocking && (
          <Notice>
            Moving this invoice back to {STATUS_LABELS[selected]} unlocks it, so it can be
            regenerated or deleted. Only do this if it wasn’t actually sent.
          </Notice>
        )}

        <div className="flex gap-3 pt-1">
          <Button className="flex-1" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="primary" className="flex-1" onClick={() => void save()} disabled={busy || selected === invoice.status}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
