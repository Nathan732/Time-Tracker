import { Link } from 'react-router-dom'
import { Card } from '../../components/Card'
import { ChevronRightIcon } from '../../components/icons'
import { formatPeriod } from '../../lib/invoice'
import type { UnbilledWeek } from '../../lib/reminders'
import { formatDuration } from '../../lib/time'

/** Past weeks with hours that haven't been invoiced yet. Each row starts an invoice for that week. */
export function UnbilledWeeks({ weeks }: { weeks: UnbilledWeek[] }) {
  if (weeks.length === 0) return null
  return (
    <Card className="!p-0 overflow-hidden">
      <div className="px-5 pt-4">
        <h2 className="font-semibold">Not yet invoiced</h2>
        <p className="text-sm text-muted">Tap a week to create its invoice.</p>
      </div>
      <ul className="mt-2 divide-y divide-line">
        {weeks.map((w) => (
          <li key={w.startKey}>
            <Link
              to={`/invoices/new?start=${w.startKey}&end=${w.endKey}`}
              className="flex min-h-14 items-center gap-3 px-5 py-2 transition active:bg-line/60"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{formatPeriod(w.startKey, w.endKey)}</p>
                <p className="text-xs text-muted">
                  {formatDuration(w.minutes)} · {w.sessions} {w.sessions === 1 ? 'session' : 'sessions'}
                </p>
              </div>
              <ChevronRightIcon width={18} height={18} className="text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
