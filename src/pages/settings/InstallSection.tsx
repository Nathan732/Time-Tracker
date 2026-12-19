import { useState } from 'react'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { useInstallState, useOfflineReady } from '../../lib/useInstall'

/** Install and offline status, with iPhone-specific steps. */
export function InstallSection() {
  const { standalone, ios, canPrompt, promptInstall } = useInstallState()
  const offlineReady = useOfflineReady()
  const [busy, setBusy] = useState(false)

  return (
    <Card>
      <h2 className="text-lg font-semibold">Install & offline</h2>

      <dl className="mt-3 space-y-2 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">Home Screen app</dt>
          <dd className={`font-semibold ${standalone ? 'text-accent' : ''}`}>
            {standalone ? 'Installed' : 'Not installed'}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">Works without internet</dt>
          <dd className={`font-semibold ${offlineReady ? 'text-accent' : ''}`}>
            {offlineReady ? 'Ready' : 'Getting ready…'}
          </dd>
        </div>
      </dl>

      {!standalone && ios && (
        <div className="mt-4 space-y-3 rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
          <p className="font-semibold">Add this app to your Home Screen</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Tap the Share button (the square with an arrow) in Safari.</li>
            <li>Scroll down and tap “Add to Home Screen”.</li>
            <li>Tap “Add”, then open the app from your Home Screen.</li>
          </ol>
          <p>
            This matters: if you only use it inside Safari, iPhone can erase the saved data after
            about a week of not opening it. Installed apps don’t have that problem.
          </p>
        </div>
      )}

      {!standalone && !ios && canPrompt && (
        <Button
          variant="primary"
          className="mt-4 w-full"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            await promptInstall()
            setBusy(false)
          }}
        >
          Install app
        </Button>
      )}

      {!standalone && !ios && !canPrompt && (
        <p className="mt-4 text-sm text-muted">
          To install, use your browser’s menu and choose “Install app” or “Add to Home Screen”.
        </p>
      )}
    </Card>
  )
}
