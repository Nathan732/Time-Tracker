import { Card } from '../../components/Card'
import { PlusIcon } from '../../components/icons'
import { SessionRow } from '../../components/SessionRow'
import { formatDuration } from '../../lib/time'
import type { DayData } from '../../lib/timesheet'
import type { WorkSession } from '../../lib/types'

interface Props {
  day: DayData
  isToday: boolean
  isFuture: boolean
  /** Session ID → invoice number, for marking sessions that were already billed. */
  invoicedMap: Map<string, string>
  onSelectSession: (s: WorkSession) => void
  onAdd: (dayKey: string) => void
}

/** One day: its date, total, sessions, and a button to add a missed session. */
export function DayCard({ day, isToday, isFuture, invoicedMap, onSelectSession, onAdd }: Props) {
  const label = day.date.toLocaleDateString([], {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  })

  return (
    <Card className={`!p-0 ${isFuture ? 'opacity-60' : ''}`}>
      <div className="flex items-center gap-3 px-5 pt-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">
            {label}
            {isToday && (
              <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 align-middle text-[11px] font-semibold text-accent">
                Today
              </span>
            )}
          </h2>
        </div>
        <span className="tabular text-sm font-semibold">
          {day.minutes > 0 ? formatDuration(day.minutes) : '–'}
        </span>
        {!isFuture && (
          <button
            type="button"
            onClick={() => onAdd(day.key)}
            aria-label={`Add a session on ${label}`}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent transition active:scale-95"
          >
            <PlusIcon width={18} height={18} />
          </button>
        )}
      </div>

      {day.sessions.length > 0 ? (
        <ul className="mt-1 divide-y divide-line px-5 pb-1">
          {day.sessions.map((s) => (
            <li key={s.id}>
              <SessionRow session={s} invoiceNumber={invoicedMap.get(s.id)} onSelect={onSelectSession} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 pb-4 pt-1 text-sm text-muted">No sessions</p>
      )}
    </Card>
  )
}
