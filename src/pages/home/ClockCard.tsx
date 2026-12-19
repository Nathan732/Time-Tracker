import { Card, Label } from '../../components/Card'
import { PlayIcon, StopIcon } from '../../components/icons'
import { formatClock, formatTime } from '../../lib/time'

interface Props {
  /** ISO start of the active session, or null when clocked out. */
  activeStart: string | null
  now: Date
  /** True while saved data is still loading, so a tap can't race the load. */
  disabled?: boolean
  onToggle: () => void
  /** Tap the start time to correct a forgotten or mistimed clock-in. */
  onEditStart: () => void
}

/** Primary card: current status, live timer and the big clock in/out button. */
export function ClockCard({
  activeStart,
  now,
  disabled,
  onToggle,
  onEditStart,
}: Props) {
  const active = activeStart !== null
  // Elapsed time always comes from the stored start timestamp, never a counter.
  const elapsedMs = active ? now.getTime() - Date.parse(activeStart) : 0

  return (
    <Card className="flex flex-col items-center py-8 text-center">
      <div
        className={`mb-6 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold tracking-wide ${
          active ? 'bg-accent-soft text-accent' : 'bg-line text-muted'
        }`}
      >
        <span
          className={`h-2 w-2 rounded-full ${active ? 'bg-accent' : 'bg-muted'}`}
        />
        {active ? 'CLOCKED IN' : 'CLOCKED OUT'}
      </div>

      <p
        className={`tabular text-6xl font-light tracking-tight ${
          active ? 'text-ink' : 'text-muted/60'
        }`}
      >
        {formatClock(elapsedMs)}
      </p>

      <div className="mt-2 h-6">
        {active && (
          <button
            type="button"
            onClick={onEditStart}
            className="rounded-lg px-2 py-0.5 transition active:opacity-60"
          >
            <Label>Started at {formatTime(activeStart)} · Edit</Label>
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        className={`mt-8 flex h-28 w-28 items-center justify-center rounded-full shadow-lg transition active:scale-95 disabled:opacity-50 disabled:active:scale-100 ${
          active
            ? 'bg-ink text-canvas animate-pulse-ring'
            : 'bg-accent text-white hover:bg-accent-strong'
        }`}
        aria-label={active ? 'Clock out' : 'Clock in'}
      >
        {active ? (
          <StopIcon width={40} height={40} />
        ) : (
          <PlayIcon width={44} height={44} className="ml-1" />
        )}
      </button>
      <p className="mt-3 text-sm font-medium text-muted">
        {active ? 'Tap to clock out' : 'Tap to clock in'}
      </p>
    </Card>
  )
}
