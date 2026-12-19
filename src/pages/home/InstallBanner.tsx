import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { useInstallState } from '../../lib/useInstall'

const DISMISSED_KEY = 'tt-install-dismissed'

function wasDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

/** A one-time nudge to install, shown only in a browser tab on phones. */
export function InstallBanner() {
  const navigate = useNavigate()
  const { standalone, ios, canPrompt, promptInstall } = useInstallState()
  const [dismissed, setDismissed] = useState(wasDismissed)

  if (standalone || dismissed || (!ios && !canPrompt)) return null

  function dismiss() {
    try {
      localStorage.setItem(DISMISSED_KEY, '1')
    } catch {
      // Private mode: it will just show again next time.
    }
    setDismissed(true)
  }

  return (
    <Card className="!border-accent/30 !bg-accent-soft">
      <p className="font-semibold text-accent">Install this app</p>
      <p className="mt-1 text-sm text-ink/80">
        Add it to your Home Screen to open it in one tap, use it offline, and keep your data safe from
        Safari clearing it.
      </p>
      <div className="mt-3 flex gap-3">
        <Button className="min-h-11 flex-1 text-sm" onClick={dismiss}>
          Not now
        </Button>
        {canPrompt ? (
          <Button variant="primary" className="min-h-11 flex-1 text-sm" onClick={() => void promptInstall()}>
            Install
          </Button>
        ) : (
          <Button variant="primary" className="min-h-11 flex-1 text-sm" onClick={() => navigate('/settings')}>
            Show me how
          </Button>
        )}
      </div>
    </Card>
  )
}
