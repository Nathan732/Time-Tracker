import { formatDuration, formatTime, toLocalDateKey } from '../lib/time'
import type { WorkSession } from '../lib/types'
import { ChevronRightIcon } from './icons'

/** One tappable session in a list. Shared by Home and the timesheet. */
export function SessionRow({
  session,
  invoiceNumber,
  onSelect,
}: {
  session: WorkSession
  /** The invoice this session was billed on, if any. */
  invoiceNumber?: string
  onSelect: (s: WorkSession) => void
}) {
  const running = session.end === null
  const endsNextDay =
    !running && toLocalDateKey(new Date(session.end!)) !== session.date
  return (
    <button
      type="button"
      onClick={() => onSelect(session)}
      className="flex w-full items-center gap-3 py-3 text-left transition active:opacity-60"
    >
      <div className="min-w-0 flex-1">
        <p className="tabular text-sm font-medium">
          {formatTime(session.start)} –{' '}
          {running ? 'now' : formatTime(session.end!)}
          {endsNextDay && <span className="ml-1 text-xs text-muted">+1 day</span>}
        </p>
        <p
          className={`truncate text-sm ${
            session.description ? 'text-ink' : 'italic text-muted'
          }`}
        >
          {session.description || 'Add a description'}
        </p>
        {invoiceNumber && (
          <p className="text-xs font-medium text-accent">Invoiced on {invoiceNumber}</p>
        )}
      </div>
      <span className="tabular text-sm font-semibold">
        {running ? 'Running' : formatDuration(session.durationMinutes)}
      </span>
      <ChevronRightIcon width={16} height={16} className="text-muted" />
    </button>
  )
}
