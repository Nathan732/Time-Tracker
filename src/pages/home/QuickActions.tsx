import { Link } from 'react-router-dom'
import {
  CalendarIcon,
  ChevronRightIcon,
  InvoiceIcon,
  PlusIcon,
} from '../../components/icons'

const rowClass =
  'flex min-h-14 w-full items-center gap-3 px-5 text-left transition active:bg-line/60'

function RowContent({
  label,
  Icon,
}: {
  label: string
  Icon: typeof PlusIcon
}) {
  return (
    <>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
        <Icon width={20} height={20} />
      </span>
      <span className="flex-1 font-medium">{label}</span>
      <ChevronRightIcon width={18} height={18} className="text-muted" />
    </>
  )
}

/** Clock in/out lives on the big button above, so it isn't repeated here. */
export function QuickActions({ onAddSession }: { onAddSession: () => void }) {
  return (
    <section
      aria-label="Quick actions"
      className="overflow-hidden rounded-card border border-line bg-card shadow-card animate-fade-up"
    >
      <button type="button" onClick={onAddSession} className={rowClass}>
        <RowContent label="Add manual session" Icon={PlusIcon} />
      </button>
      <Link to="/timesheet" className={`${rowClass} border-t border-line`}>
        <RowContent label="View this week's timesheet" Icon={CalendarIcon} />
      </Link>
      <Link to="/invoices/new" className={`${rowClass} border-t border-line`}>
        <RowContent label="Generate invoice" Icon={InvoiceIcon} />
      </Link>
    </section>
  )
}
