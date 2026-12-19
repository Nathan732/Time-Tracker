import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from './Button'

/**
 * Registers the offline service worker and, when a new version of the app has
 * downloaded, asks before switching to it, so nothing reloads while she is busy.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      // Installed iPhone apps rarely re-check for updates on their own, so check
      // whenever the app comes back to the foreground.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void registration.update().catch(() => {})
      })
    },
  })

  if (!needRefresh) return null

  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 mx-auto w-[calc(100%-2rem)] max-w-xl animate-fade-up rounded-2xl border border-line bg-card p-4 shadow-card md:bottom-6"
    >
      <p className="font-semibold">A new version is ready</p>
      <p className="mt-0.5 text-sm text-muted">
        Update now to get the latest improvements. The app will reload.
      </p>
      <div className="mt-3 flex gap-3">
        <Button className="min-h-11 flex-1 text-sm" onClick={() => setNeedRefresh(false)}>
          Later
        </Button>
        <Button variant="primary" className="min-h-11 flex-1 text-sm" onClick={() => void updateServiceWorker(true)}>
          Update
        </Button>
      </div>
    </div>
  )
}
