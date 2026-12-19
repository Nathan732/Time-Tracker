import { useMemo, useState, type FormEvent } from 'react'
import { formatDuration } from '../lib/time'
import type { WorkSession } from '../lib/types'
import { useSessions } from '../state/SessionsContext'
import { useSettings } from '../state/SettingsContext'
import { Button } from './Button'
import { Field, inputClass } from './Field'
import { Notice } from './Notice'
import { Sheet } from './Sheet'

/**
 * Shown right after clocking out. The session is already saved, so closing this
 * without typing anything never loses the hours; the description can be added later.
 */
export function DescribeSheet({
  session,
  onClose,
}: {
  session: WorkSession
  onClose: () => void
}) {
  const { sessions, setDescription } = useSessions()
  const { settings } = useSettings()
  // Pre-fill the default so confirming is one tap; it's only saved if she presses Save.
  const [text, setText] = useState(session.description || settings.app.defaultDescription)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Recent distinct descriptions, so repeat work is one tap.
  const suggestions = useMemo(() => {
    const recent: string[] = []
    const newestFirst = [...sessions].sort((a, b) => b.start.localeCompare(a.start))
    for (const s of newestFirst) {
      if (s.description && !recent.includes(s.description)) recent.push(s.description)
      if (recent.length === 4) break
    }
    return recent
  }, [sessions])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const result = await setDescription(session.id, text)
    setBusy(false)
    if (result.ok) onClose()
    else setError(result.message)
  }

  return (
    <Sheet title="Nice work!" onClose={onClose} closeOnBackdrop={false}>
      <form onSubmit={onSubmit} className="space-y-4">
        <p className="text-muted">
          You logged{' '}
          <span className="font-semibold text-ink">
            {formatDuration(session.durationMinutes)}
          </span>
          . What did you work on?
        </p>

        <Field label="Work description" htmlFor="describe-text">
          <input
            id="describe-text"
            className={inputClass}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g. Client calls and email"
            maxLength={200}
            autoFocus
          />
        </Field>

        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setText(s)}
                className="max-w-full truncate rounded-full border border-line bg-canvas px-3 py-1.5 text-sm transition active:scale-95"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {error && <Notice tone="danger">{error}</Notice>}

        <Button type="submit" variant="primary" className="w-full" disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2 text-sm font-semibold text-muted"
        >
          Skip for now
        </button>
      </form>
    </Sheet>
  )
}
