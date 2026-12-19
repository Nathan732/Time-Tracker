import { Link } from 'react-router-dom'
import { Card, Label } from '../../components/Card'
import { SessionRow } from '../../components/SessionRow'
import { StatusChip } from '../../components/StatusChip'
import { formatDuration, formatUsd } from '../../lib/time'
import type { InvoiceStatus, WorkSession } from '../../lib/types'

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <Label>{label}</Label>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  )
}

export interface TodaySummary {
  minutes: number
  sessions: WorkSession[]
  lastDescription: string | null
}

export function TodayCard({
  today,
  invoicedMap,
  onSelectSession,
}: {
  today: TodaySummary
  invoicedMap: Map<string, string>
  onSelectSession: (s: WorkSession) => void
}) {
  return (
    <Card>
      <h2 className="mb-4 text-lg font-semibold">Today</h2>
      <div className="grid grid-cols-2 gap-4">
        <Stat label="Hours" value={formatDuration(today.minutes)} />
        <Stat label="Sessions" value={String(today.sessions.length)} />
      </div>
      <div className="mt-5 border-t border-line pt-4">
        <Label>Latest work</Label>
        <p className="mt-1 text-ink">
          {today.lastDescription ?? (
            <span className="text-muted">Nothing logged yet today.</span>
          )}
        </p>
      </div>
      {today.sessions.length > 0 && (
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {[...today.sessions].reverse().map((s) => (
            <li key={s.id}>
              <SessionRow session={s} invoiceNumber={invoicedMap.get(s.id)} onSelect={onSelectSession} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export interface WeekSummary {
  minutes: number
  sessions: number
  /** Null until an hourly rate is set in Settings. */
  earningsCents: number | null
  /** Furthest-along invoice covering this week, or null if it hasn't been invoiced. */
  invoiceStatus: InvoiceStatus | null
}

export function WeekCard({ week }: { week: WeekSummary }) {
  return (
    <Card>
      <h2 className="mb-4 text-lg font-semibold">This week</h2>
      <div className="grid grid-cols-2 gap-4">
        <Stat label="Hours" value={formatDuration(week.minutes)} />
        <Stat label="Sessions" value={String(week.sessions)} />
        <Stat
          label="Est. earnings"
          value={week.earningsCents === null ? '—' : formatUsd(week.earningsCents)}
        />
        <div>
          <Label>Invoice</Label>
          <div className="mt-2">
            {week.invoiceStatus ? (
              <StatusChip status={week.invoiceStatus} />
            ) : (
              <span className="inline-block rounded-full bg-warn-soft px-3 py-1 text-xs font-semibold text-warn">
                Not invoiced
              </span>
            )}
          </div>
        </div>
      </div>
      {week.earningsCents === null && (
        <p className="mt-4 text-sm text-muted">
          <Link to="/settings" className="font-semibold text-accent">
            Set your hourly rate
          </Link>{' '}
          to see earnings.
        </p>
      )}
    </Card>
  )
}
