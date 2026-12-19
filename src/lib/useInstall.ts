import { useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export interface InstallState {
  /** Already running as an installed app (from the Home Screen). */
  standalone: boolean
  ios: boolean
  /** Android/desktop Chrome can show its own install prompt. */
  canPrompt: boolean
  promptInstall: () => Promise<void>
}

function detectStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    // Older iOS Safari reports installed state here.
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function detectIos(): boolean {
  const ua = navigator.userAgent
  // iPadOS 13+ pretends to be a Mac, but has touch points.
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
}

/** Whether the app is installed, and how it can be installed on this device. */
export function useInstallState(): InstallState {
  const [standalone, setStandalone] = useState(detectStandalone)
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault() // keep it so we can offer our own Install button
      setDeferred(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setDeferred(null)
      setStandalone(true)
    }
    const media = window.matchMedia('(display-mode: standalone)')
    const onMode = () => setStandalone(detectStandalone())
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    media.addEventListener('change', onMode)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
      media.removeEventListener('change', onMode)
    }
  }, [])

  return {
    standalone,
    ios: detectIos(),
    canPrompt: deferred !== null,
    promptInstall: async () => {
      if (!deferred) return
      await deferred.prompt()
      await deferred.userChoice
      setDeferred(null)
    },
  }
}

/**
 * True once the offline service worker is installed and active. From then on the
 * app opens without a connection (the very first page view isn't covered yet,
 * but every launch after it is).
 */
export function useOfflineReady(): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    let cancelled = false
    // Resolves only once a worker is active.
    void navigator.serviceWorker.ready.then(() => {
      if (!cancelled) setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])
  return ready
}
