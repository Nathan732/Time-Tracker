import { useState, type FormEvent } from 'react'
import { STATUS_LABELS, isFrozen } from '../lib/invoice'
import { fromInputValue, toInputValue, toLocalDateKey } from '../lib/time'
import type { WorkSession } from '../lib/types'
import { useInvoices } from '../state/InvoicesContext'
import { useSessions } from '../state/SessionsContext'
import { useSettings } from '../state/SettingsContext'
import { Button } from './Button'
import { ConfirmDialog } from './ConfirmDialog'
import { Field, inputClass } from './Field'
import { Notice } from './Notice'
import { Sheet } from './Sheet'

interface Props {
  /** The session to edit, or null to add a manual one. */
  session: WorkSession | null
  /** ISO end to pre-fill when finishing a running session. */
  suggestedEnd?: string
  /** Local date (YYYY-MM-DD) a new session should default to. */
  initialDay?: string
  title?: string
  onClose: () => void
}

/** Add, correct, finish or delete a session. */
export function SessionEditor({
  session,
  suggestedEnd,
  initialDay,
  title,
  onClose,
}: Props) {
  const { addSession, updateSession, deleteSession } = useSessions()
  const { settings } = useSettings()
  const { invoices } = useInvoices()

  // Invoices this session was already billed on. Editing it later doesn't change them.
  const billedOn = session
    ? invoices.filter((i) => i.lines.some((l) => l.sessionId === session.id))
    : []
  const billedText = billedOn
    .map((i) => `${i.number} (${STATUS_LABELS[i.status].toLowerCase()})`)
    .join(', ')
  const billedLocked = billedOn.some(isFrozen)

  // New sessions default to the last hour, or 9-10 AM when adding to another day.
  const otherDay = initialDay && initialDay !== toLocalDateKey(new Date())

  const [start, setStart] = useState(() => {
    if (session) return toInputValue(session.start)
    if (otherDay) return `${initialDay}T09:00`
    const d = new Date()
    d.setHours(d.getHours() - 1)
    return toInputValue(d.toISOString())
  })
  const [end, setEnd] = useState(() => {
    if (session?.end) return toInputValue(session.end)
    if (session) return suggestedEnd ? toInputValue(suggestedEnd) : ''
    if (otherDay) return `${initialDay}T10:00`
    return toInputValue(new Date().toISOString())
  })
  const [description, setDescription] = useState(
    session ? session.description : settings.app.defaultDescription,
  )
  const [notes, setNotes] = useState(session?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const running = session !== null && session.end === null
  const heading =
    title ?? (session === null ? 'Add session' : running ? 'Edit running session' : 'Edit session')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    // Keep the stored timestamp (with seconds) unless the user actually changed
    // the field, so saving without edits never nudges a session's duration.
    const startIso =
      session && start === toInputValue(session.start)
        ? session.start
        : fromInputValue(start)
    const endIso = !end
      ? null
      : session?.end && end === toInputValue(session.end)
        ? session.end
        : fromInputValue(end)

    if (!startIso || (end && !endIso)) {
      setError('Please enter a valid start and end time.')
      return
    }

    setBusy(true)
    const fields = { start: startIso, end: endIso, description, notes }
    const result = session
      ? await updateSession(session.id, fields)
      : await addSession(fields)
    setBusy(false)
    if (result.ok) onClose()
    else setError(result.message)
  }

  async function onDelete() {
    if (!session) return
    setBusy(true)
    const result = await deleteSession(session.id)
    setBusy(false)
    if (result.ok) onClose()
    else {
      setConfirmingDelete(false)
      setError(result.message)
    }
  }

  return (
    <>
      <Sheet title={heading} onClose={onClose} closeOnBackdrop={false}>
        <form onSubmit={onSubmit} className="space-y-4">
          {billedOn.length > 0 && (
            <Notice>
              <span className="block font-semibold">Already on an invoice</span>
              This session is on {billedText}. Changing or deleting it won’t change{' '}
              {billedOn.length === 1 ? 'that invoice' : 'those invoices'}
              {billedLocked ? ', which is locked' : ''}, but{' '}
              {billedOn.length === 1 ? 'it' : 'they'} may need revision afterwards.
            </Notice>
          )}
          <Field label="Start" htmlFor="session-start">
            <input
              id="session-start"
              type="datetime-local"
              className={inputClass}
              value={start}
              onChange={(e) => setStart(e.target.value)}
              required
            />
          </Field>
          <Field
            label="End"
            htmlFor="session-end"
            hint={running ? 'Leave empty to keep the session running.' : undefined}
          >
            <input
              id="session-end"
              type="datetime-local"
              className={inputClass}
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              required={!running}
            />
          </Field>
          <Field label="What did you work on?" htmlFor="session-description">
            <input
              id="session-description"
              className={inputClass}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Client calls and email"
              maxLength={200}
            />
          </Field>
          <Field label="Notes (optional)" htmlFor="session-notes">
            <textarea
              id="session-notes"
              className={`${inputClass} min-h-24 resize-none`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>

          {error && <Notice tone="danger">{error}</Notice>}

          <div className="flex gap-3 pt-1">
            <Button className="flex-1" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" className="flex-1" disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </Button>
          </div>

          {session && (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="w-full py-2 text-sm font-semibold text-danger"
            >
              Delete session
            </button>
          )}
        </form>
      </Sheet>

      {confirmingDelete && (
        <ConfirmDialog
          title="Delete this session?"
          message={
            billedOn.length > 0
              ? `This permanently removes the session and its hours from your timesheet. It’s on ${billedText}, which won’t change but may need revision. This can’t be undone.`
              : 'This permanently removes the session and its hours from your timesheet. This can’t be undone.'
          }
          confirmLabel="Delete"
          busy={busy}
          onConfirm={onDelete}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </>
  )
}
