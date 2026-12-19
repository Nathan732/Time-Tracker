import type { InvoiceArtifacts } from './useInvoiceArtifacts'
import { InvoicePages } from './InvoicePages'
import { Notice } from './Notice'

/** The invoice preview, with a loading state and a friendly error if it can't be built. */
export function InvoicePreviewPanel({ artifacts }: { artifacts: InvoiceArtifacts }) {
  if (artifacts.failed) {
    return (
      <Notice tone="danger">
        We couldn’t build the invoice preview. Nothing has been lost. Check the details you
        entered and try again.
      </Notice>
    )
  }
  if (!artifacts.laid) {
    return (
      <div className="flex aspect-[612/792] w-full items-center justify-center rounded-xl border border-line bg-card text-sm text-muted">
        Preparing preview…
      </div>
    )
  }
  return <InvoicePages doc={artifacts.laid} />
}
