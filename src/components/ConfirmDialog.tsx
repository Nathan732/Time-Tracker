import { useState, type ReactNode } from 'react'
import { Button } from './Button'
import { inputClass } from './Field'
import { Sheet } from './Sheet'

interface Props {
  title: string
  message: ReactNode
  confirmLabel: string
  busy?: boolean
  /** Red for destructive actions (the default); green for a plain "are you sure". */
  tone?: 'danger' | 'primary'
  /** If set, the user must type this word before the confirm button works. */
  requireText?: string
  onConfirm: () => void
  onCancel: () => void
}

/** Confirmation for destructive actions. Cancel is the safe, default-looking choice. */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  busy,
  tone = 'danger',
  requireText,
  onConfirm,
  onCancel,
}: Props) {
  const [typed, setTyped] = useState('')
  const locked =
    requireText !== undefined &&
    typed.trim().toLowerCase() !== requireText.toLowerCase()

  return (
    <Sheet title={title} onClose={onCancel} centered>
      <div className="mb-6 space-y-4 text-muted">
        <p>{message}</p>
        {requireText && (
          <div>
            <label htmlFor="confirm-text" className="mb-1.5 block text-sm font-medium text-ink">
              Type {requireText} to confirm
            </label>
            <input
              id="confirm-text"
              className={inputClass}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
            />
          </div>
        )}
      </div>
      <div className="flex gap-3">
        <Button className="flex-1" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button
          variant={tone}
          className="flex-1"
          onClick={onConfirm}
          disabled={busy || locked}
        >
          {confirmLabel}
        </Button>
      </div>
    </Sheet>
  )
}
