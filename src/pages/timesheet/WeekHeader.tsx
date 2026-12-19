import { Card } from '../../components/Card'
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from '../../components/icons'
import { formatDuration, toLocalDateKey } from '../../lib/time'
import type { WeekData } from '../../lib/timesheet'

const iconButton =
  'flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card transition active:scale-95 disabled:opacity-35 disabled:active:scale-100'

function rangeLabel(week: WeekData): string {
  const first = week.days[0].date
  const last = week.days[6].date
  const fmt = (d: Date, withMonth = true) =>
    d.toLocaleDateString([], withMonth ? { month: 'short', day: 'numeric' } : { day: 'numeric' })
  return first.getMonth() === last.getMonth()
    ? `${fmt(first)} – ${fmt(last, false)}`
    : `${fmt(first)} – ${fmt(last)}`
}

interface Props {
  week: WeekData
  isCurrentWeek: boolean
  onPrev: () => void
  onNext: () => void
  onThisWeek: () => void
  /** Jump to the week containing the picked date (YYYY-MM-DD). */
  onPickDate: (dateKey: string) => void
}

/** Week navigation plus the week's total hours. */
export function WeekHeader({
  week,
  isCurrentWeek,
  onPrev,
  onNext,
  onThisWeek,
  onPickDate,
}: Props) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={onPrev} className={iconButton} aria-label="Previous week">
          <ChevronLeftIcon width={20} height={20} />
        </button>

        <div className="min-w-0 text-center">
          <p className="text-lg font-semibold tracking-tight">{rangeLabel(week)}</p>
          <p className="text-xs text-muted">
            {week.days[0].date.getFullYear()}
            {!isCurrentWeek && (
              <>
                {' · '}
                <button type="button" onClick={onThisWeek} className="font-semibold text-accent">
                  Back to this week
                </button>
              </>
            )}
          </p>
        </div>

        <div className="flex gap-2">
          {/* The date input sits invisibly over the icon so iOS opens its native picker. */}
          <div className="relative">
            <span className={iconButton} aria-hidden="true">
              <CalendarIcon width={20} height={20} />
            </span>
            <input
              type="date"
              value=""
              aria-label="Jump to a date"
              max={toLocalDateKey(new Date())}
              onChange={(e) => e.target.value && onPickDate(e.target.value)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>
          <button
            type="button"
            onClick={onNext}
            disabled={isCurrentWeek}
            className={iconButton}
            aria-label="Next week"
          >
            <ChevronRightIcon width={20} height={20} />
          </button>
        </div>
      </div>

      <div className="mt-5 flex items-end justify-between border-t border-line pt-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">Week total</p>
          <p className="tabular text-4xl font-light tracking-tight">
            {formatDuration(week.minutes)}
          </p>
        </div>
        <p className="pb-1 text-sm text-muted">
          {week.sessionCount} {week.sessionCount === 1 ? 'session' : 'sessions'}
        </p>
      </div>
      {week.hasRunning && (
        <p className="mt-3 text-xs text-muted">
          A running session is listed below but isn’t counted until you clock out.
        </p>
      )}
    </Card>
  )
}
