import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Notice } from '../components/Notice'
import { PageHeader } from '../components/PageHeader'
import { SessionEditor } from '../components/SessionEditor'
import { DescribeSheet } from '../components/DescribeSheet'
import { isLongRunning } from '../lib/sessions'
import { invoiceDrift, invoicedSessionMap, statusForRange } from '../lib/invoice'
import { billedCents } from '../lib/money'
import { WEEKDAY_NAMES, isReminderDue, unbilledWeeks } from '../lib/reminders'
import { completedInRange, latestDescription, totalMinutes } from '../lib/summary'
import { formatDuration, minutesBetween, toLocalDateKey } from '../lib/time'
import { buildWeek, weekStartFor } from '../lib/timesheet'
import type { WorkSession } from '../lib/types'
import { useNow } from '../lib/useNow'
import { useSessions } from '../state/SessionsContext'
import { useInvoices } from '../state/InvoicesContext'
import { useSettings } from '../state/SettingsContext'
import { ClockCard } from './home/ClockCard'
import { InstallBanner } from './home/InstallBanner'
import { QuickActions } from './home/QuickActions'
import { ReminderCard } from './home/ReminderCard'
import { TodayCard, WeekCard } from './home/SummaryCards'
import { UnbilledWeeks } from './home/UnbilledWeeks'

function greeting(d: Date): string {
  const h = d.getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

interface EditorState {
  /** Null means "add a manual session". */
  session: WorkSession | null
  suggestedEnd?: string
  title?: string
}

export function Home() {
  const now = useNow()
  const navigate = useNavigate()
  const { sessions, active, status, reload, clockIn, clockOut } = useSessions()
  const { settings } = useSettings()
  const { invoices } = useInvoices()

  const [editor, setEditor] = useState<EditorState | null>(null)
  const [describingId, setDescribingId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const todayKey = toLocalDateKey(now)
  const today = completedInRange(sessions, todayKey, todayKey)
  const week = buildWeek(sessions, weekStartFor(now, settings.app.weekStartsOn))
  const rate = settings.payment.hourlyRateCents
  const describing = sessions.find((s) => s.id === describingId) ?? null
  const invoicedMap = useMemo(() => invoicedSessionMap(invoices), [invoices])
  // Invoices whose billed sessions have since been edited or deleted.
  const needsReview = invoices.filter((i) => invoiceDrift(i, sessions).length > 0)

  // Hours that aren't on any invoice yet: this week (for the reminder) and earlier weeks.
  const unbilled = unbilledWeeks(sessions, invoices, settings.app.weekStartsOn, now, { includeCurrent: true })
  const thisWeekUnbilled = unbilled.find((w) => w.startKey === week.startKey)
  const earlierUnbilled = unbilled.filter((w) => w.startKey !== week.startKey).slice(0, 4)
  const showReminder = thisWeekUnbilled !== undefined && isReminderDue(now, settings.app)

  function finishRunningSession() {
    // Open the editor with the end pre-filled (not a blind one-tap clock out) so
    // a forgotten clock-out can be corrected instead of saving a huge session.
    setEditor({
      session: active,
      suggestedEnd: new Date().toISOString(),
      title: 'Finish session',
    })
  }

  async function onToggle() {
    setMessage(null)
    if (active) {
      if (isLongRunning(active, new Date())) return finishRunningSession()
      const result = await clockOut()
      if (result.ok) setDescribingId(result.value.id)
      else setMessage(result.message)
    } else {
      const result = await clockIn()
      if (!result.ok) setMessage(result.message)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={greeting(now)}
        subtitle={now.toLocaleDateString([], {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
        })}
      />

      {status === 'error' && (
        <Notice tone="danger" action={{ label: 'Try again', onClick: () => void reload() }}>
          We couldn’t open your saved data. Nothing has been deleted. Close other
          copies of the app and try again.
        </Notice>
      )}

      {active && isLongRunning(active, now) && (
        <Notice action={{ label: 'Fix the end time', onClick: finishRunningSession }}>
          This session has been running for{' '}
          {formatDuration(minutesBetween(active.start, now))}. Did you forget to
          clock out?
        </Notice>
      )}

      {needsReview.length > 0 && (
        <Notice
          action={{
            label: needsReview.length === 1 ? 'Review invoice' : 'Review invoices',
            onClick: () =>
              navigate(needsReview.length === 1 ? `/invoices/${needsReview[0].id}` : '/invoices'),
          }}
        >
          {needsReview.length === 1
            ? `${needsReview[0].number} may need revision because a session on it was changed.`
            : `${needsReview.length} invoices may need revision because sessions on them were changed.`}
        </Notice>
      )}

      {message && <Notice tone="danger">{message}</Notice>}

      {showReminder && thisWeekUnbilled && (
        <ReminderCard
          today={WEEKDAY_NAMES[now.getDay()]}
          reminderDay={WEEKDAY_NAMES[settings.app.reminderDay]}
          hours={formatDuration(thisWeekUnbilled.minutes)}
          clockedIn={active !== null}
        />
      )}

      <ClockCard
        activeStart={active?.start ?? null}
        now={now}
        disabled={status !== 'ready'}
        onToggle={() => void onToggle()}
        onEditStart={() => setEditor({ session: active })}
      />
      <InstallBanner />
      <TodayCard
        today={{
          minutes: totalMinutes(today),
          sessions: today,
          lastDescription: latestDescription(today),
        }}
        invoicedMap={invoicedMap}
        onSelectSession={(s) => setEditor({ session: s })}
      />
      <WeekCard
        week={{
          minutes: week.minutes,
          sessions: week.sessionCount,
          earningsCents:
            rate === null
              ? null
              : billedCents(
                  week.days.flatMap((d) => d.sessions).filter((s) => s.end !== null).map((s) => s.durationMinutes),
                  rate,
                ),
          invoiceStatus: statusForRange(invoices, week.startKey, week.endKey),
        }}
      />
      <UnbilledWeeks weeks={earlierUnbilled} />
      <QuickActions onAddSession={() => setEditor({ session: null })} />

      {editor && (
        <SessionEditor
          key={editor.session?.id ?? 'new'}
          session={editor.session}
          suggestedEnd={editor.suggestedEnd}
          title={editor.title}
          onClose={() => setEditor(null)}
        />
      )}
      {describing && (
        <DescribeSheet session={describing} onClose={() => setDescribingId(null)} />
      )}
    </div>
  )
}
