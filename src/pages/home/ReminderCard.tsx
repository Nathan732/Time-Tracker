import { Link } from 'react-router-dom'
import { Card } from '../../components/Card'

interface Props {
  /** Name of today, e.g. "Friday". */
  today: string
  /** Name of the configured reminder day. */
  reminderDay: string
  /** Hours text for this week, e.g. "15h 42m". */
  hours: string
  /** Still clocked in, so the hours aren't final. */
  clockedIn: boolean
}

/** The weekly "time to invoice" reminder. Shown from the reminder time until the week ends. */
export function ReminderCard({ today, reminderDay, hours, clockedIn }: Props) {
  const onTheDay = today === reminderDay
  return (
    <Card className="!border-accent/30 !bg-accent-soft">
      <p className="font-semibold text-accent">
        {onTheDay ? `It’s ${today}: time to send your invoice` : 'This week’s invoice hasn’t been created yet'}
      </p>
      <p className="mt-1 text-sm text-ink/80">
        You have {hours} this week that haven’t been invoiced. Review your timesheet, then create and
        send the invoice.
      </p>
      {clockedIn && (
        <p className="mt-2 text-sm font-semibold text-warn">
          You’re still clocked in. Clock out first so everything is counted.
        </p>
      )}
      <div className="mt-3 flex gap-3">
        <Link
          to="/timesheet"
          className="flex min-h-11 flex-1 items-center justify-center rounded-2xl border border-line bg-card text-sm font-semibold transition active:scale-[0.98]"
        >
          Review timesheet
        </Link>
        <Link
          to="/invoices/new"
          className="flex min-h-11 flex-1 items-center justify-center rounded-2xl bg-accent text-sm font-semibold text-white transition active:scale-[0.98]"
        >
          Create invoice
        </Link>
      </div>
    </Card>
  )
}
