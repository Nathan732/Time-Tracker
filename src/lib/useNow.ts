import { useEffect, useState } from 'react'

/**
 * Re-renders on an interval so displays derived from timestamps stay fresh.
 * The interval is only a repaint trigger: callers compute elapsed time from
 * stored timestamps, so a throttled or suspended timer never loses time.
 */
export function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const tick = () => setNow(new Date())
    const id = window.setInterval(tick, intervalMs)
    // iOS suspends timers in the background; repaint immediately on return.
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [intervalMs])

  return now
}
