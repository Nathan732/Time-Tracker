import { useState } from 'react'
import { Button } from '../../components/Button'
import { Field, inputClass } from '../../components/Field'
import { Notice } from '../../components/Notice'
import { SegmentedSetting, SelectSetting, SettingsSection } from '../../components/SettingsFields'
import { saveFile } from '../../lib/files'
import { WEEKDAY_NAMES, buildReminderIcs } from '../../lib/reminders'
import { useSettings } from '../../state/SettingsContext'

// Monday first, to read naturally.
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]

export function RemindersSection() {
  const { settings, update } = useSettings()
  const app = settings.app
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null)

  const set = (patch: Partial<typeof app>) => update((cur) => ({ ...cur, app: { ...cur.app, ...patch } }))

  async function addToCalendar() {
    setMessage(null)
    try {
      const ics = buildReminderIcs(app, new Date())
      const blob = new Blob([ics], { type: 'text/calendar' })
      const outcome = await saveFile('invoice-reminder.ics', blob)
      if (outcome === 'cancelled') return
      setMessage({
        tone: 'success',
        text:
          outcome === 'shared'
            ? 'Choose Calendar to add the weekly reminder.'
            : 'Downloaded. Open the file to add the weekly reminder to your calendar.',
      })
    } catch {
      setMessage({ tone: 'danger', text: 'We couldn’t create the calendar file. Please try again.' })
    }
  }

  return (
    <SettingsSection
      title="Invoice reminder"
      description="A weekly nudge to review your timesheet and send your invoice."
    >
      <SegmentedSetting
        label="Reminder in the app"
        value={app.reminderEnabled ? 'on' : 'off'}
        options={[
          { value: 'on', label: 'On' },
          { value: 'off', label: 'Off' },
        ]}
        onChange={(v) => set({ reminderEnabled: v === 'on' })}
      />
      <SelectSetting
        id="reminder-day"
        label="Remind me on"
        value={app.reminderDay}
        options={DAY_ORDER.map((d) => ({ value: d, label: WEEKDAY_NAMES[d] }))}
        onChange={(v) => set({ reminderDay: v })}
      />
      <Field label="Starting at" htmlFor="reminder-time">
        <input
          id="reminder-time"
          type="time"
          className={inputClass}
          value={app.reminderTime}
          onChange={(e) => e.target.value && set({ reminderTime: e.target.value })}
        />
      </Field>

      <p className="text-sm text-muted">
        The reminder appears on the Home screen when you open the app, from that time until the end of
        the week, as long as this week’s hours haven’t been invoiced.
      </p>

      <div className="border-t border-line pt-4">
        <p className="mb-1 text-sm font-medium">Also remind me when the app is closed</p>
        <p className="mb-3 text-sm text-muted">
          Phones can’t send notifications from a web app that isn’t open, so add a repeating reminder to
          your Calendar. It uses the day and time above.
        </p>
        {message && <div className="mb-3"><Notice tone={message.tone}>{message.text}</Notice></div>}
        <Button className="w-full" onClick={() => void addToCalendar()}>
          Add weekly reminder to Calendar
        </Button>
      </div>
    </SettingsSection>
  )
}
