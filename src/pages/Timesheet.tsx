import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { SessionEditor } from '../components/SessionEditor'
import { invoicedSessionMap } from '../lib/invoice'
import { addDays, fromLocalDateKey, toLocalDateKey } from '../lib/time'
import { buildWeek, weekStartFor } from '../lib/timesheet'
import type { WorkSession } from '../lib/types'
import { useNow } from '../lib/useNow'
import { useSessions } from '../state/SessionsContext'
import { useInvoices } from '../state/InvoicesContext'
import { useSettings } from '../state/SettingsContext'
import { DayCard } from './timesheet/DayCard'
import { WeekHeader } from './timesheet/WeekHeader'

interface EditorState {
  session: WorkSession | null
  initialDay?: string
}

export function Timesheet() {
  const now = useNow(30_000)
  const { sessions } = useSessions()
  const { invoices } = useInvoices()
  const weekStartsOn = useSettings().settings.app.weekStartsOn
  const [params, setParams] = useSearchParams()
  const [editor, setEditor] = useState<EditorState | null>(null)

  // The selected week lives in the URL (?week=YYYY-MM-DD), so a refresh or a
  // link keeps its place. Anything unparseable falls back to the current week.
  const currentStart = weekStartFor(now, weekStartsOn)
  const requested = params.get('week')
  const parsed = requested && /^\d{4}-\d{2}-\d{2}$/.test(requested)
    ? fromLocalDateKey(requested)
    : null
  const weekStart =
    parsed && !Number.isNaN(parsed.getTime()) ? weekStartFor(parsed, weekStartsOn) : currentStart
  // Future weeks have nothing to show or add, so clamp to the current week.
  const shown = weekStart > currentStart ? currentStart : weekStart
  const isCurrentWeek = toLocalDateKey(shown) === toLocalDateKey(currentStart)

  const week = buildWeek(sessions, shown)
  const invoicedMap = useMemo(() => invoicedSessionMap(invoices), [invoices])
  const todayKey = toLocalDateKey(now)

  function goTo(start: Date) {
    const key = toLocalDateKey(start)
    setParams(key === toLocalDateKey(currentStart) ? {} : { week: key }, { replace: true })
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Timesheet" subtitle="Your hours, week by week" />

      <WeekHeader
        week={week}
        isCurrentWeek={isCurrentWeek}
        onPrev={() => goTo(addDays(shown, -7))}
        onNext={() => goTo(addDays(shown, 7))}
        onThisWeek={() => goTo(currentStart)}
        onPickDate={(key) => goTo(weekStartFor(fromLocalDateKey(key), weekStartsOn))}
      />

      {week.days.map((day) => (
        <DayCard
          key={day.key}
          day={day}
          isToday={day.key === todayKey}
          isFuture={day.key > todayKey}
          invoicedMap={invoicedMap}
          onSelectSession={(s) => setEditor({ session: s })}
          onAdd={(dayKey) => setEditor({ session: null, initialDay: dayKey })}
        />
      ))}

      {editor && (
        <SessionEditor
          key={editor.session?.id ?? `new-${editor.initialDay}`}
          session={editor.session}
          initialDay={editor.initialDay}
          onClose={() => setEditor(null)}
        />
      )}
    </div>
  )
}
