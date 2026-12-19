import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  ActiveSessionExistsError,
  deleteSessionById,
  insertActiveSession,
  listSessions,
  putSession,
} from '../lib/sessionRepo'
import {
  applyFields,
  findActive,
  startActive,
  validateTimes,
  type SessionFields,
} from '../lib/sessions'
import { minutesBetween } from '../lib/time'
import type { WorkSession } from '../lib/types'

export type Result<T = void> =
  | { ok: true; value: T }
  | { ok: false; message: string }

const ok = <T,>(value: T): Result<T> => ({ ok: true, value })
const fail = (message: string): Result<never> => ({ ok: false, message })

const STORAGE_ERROR =
  'We couldn’t save that to this device’s storage. Please try again. If it keeps happening, make sure your device has free space.'

type Status = 'loading' | 'ready' | 'error'

interface SessionsApi {
  sessions: WorkSession[]
  active: WorkSession | null
  status: Status
  reload: () => Promise<void>
  clockIn: () => Promise<Result<WorkSession>>
  clockOut: () => Promise<Result<WorkSession>>
  /** Edit an existing session (also used to finish a running one by adding an end). */
  updateSession: (id: string, fields: SessionFields) => Promise<Result<WorkSession>>
  addSession: (fields: SessionFields) => Promise<Result<WorkSession>>
  setDescription: (id: string, description: string) => Promise<Result>
  deleteSession: (id: string) => Promise<Result>
}

const SessionsContext = createContext<SessionsApi | null>(null)

export function SessionsProvider({ children }: { children: ReactNode }) {
  const [sessions, setSessions] = useState<WorkSession[]>([])
  const [status, setStatus] = useState<Status>('loading')

  const reload = useCallback(async () => {
    try {
      setSessions(await listSessions())
      setStatus('ready')
    } catch {
      // Keep any data already on screen; only flag an error if we have none.
      setStatus((s) => (s === 'ready' ? 'ready' : 'error'))
    }
  }, [])

  useEffect(() => {
    void reload()
    // Ask iOS/Safari not to evict this app's data when storage is tight.
    void navigator.storage?.persist?.()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])

  const upsert = useCallback((s: WorkSession) => {
    setSessions((prev) =>
      prev.some((p) => p.id === s.id)
        ? prev.map((p) => (p.id === s.id ? s : p))
        : [...prev, s],
    )
  }, [])

  const active = useMemo(() => findActive(sessions), [sessions])

  const clockIn = useCallback(async (): Promise<Result<WorkSession>> => {
    if (status !== 'ready') return fail('Your saved data hasn’t loaded yet.')
    if (active) return ok(active)
    const now = new Date()
    const session = startActive(now)
    const problem = validateTimes(session, sessions, now)
    if (problem) {
      // Starting "now" inside an earlier session means the device clock is behind.
      return fail(
        problem.kind === 'overlap'
          ? 'Your device’s clock looks earlier than your last session. Check Date & Time in your device settings, then try again.'
          : problem.message,
      )
    }
    try {
      await insertActiveSession(session)
    } catch (err) {
      if (err instanceof ActiveSessionExistsError) {
        // Already clocked in (e.g. a double tap). That's the state the user
        // wanted, so show the running session instead of an error.
        const latest = await listSessions().catch(() => null)
        const running = latest && findActive(latest)
        if (latest) setSessions(latest)
        if (running) return ok(running)
      }
      return fail(STORAGE_ERROR)
    }
    upsert(session)
    return ok(session)
  }, [status, active, sessions, upsert])

  const clockOut = useCallback(async (): Promise<Result<WorkSession>> => {
    if (!active) return fail('You’re not clocked in.')
    const now = new Date()
    if (now.getTime() <= Date.parse(active.start)) {
      return fail(
        'Your device’s clock is earlier than your clock-in time. Check Date & Time in your device settings, or correct the start time.',
      )
    }
    const done: WorkSession = {
      ...active,
      end: now.toISOString(),
      durationMinutes: minutesBetween(active.start, now),
      updatedAt: now.toISOString(),
    }
    try {
      await putSession(done)
    } catch {
      return fail(STORAGE_ERROR)
    }
    upsert(done)
    return ok(done)
  }, [active, upsert])

  const save = useCallback(
    async (
      base: WorkSession | null,
      fields: SessionFields,
    ): Promise<Result<WorkSession>> => {
      const now = new Date()
      const problem = validateTimes(fields, sessions, now, {
        ignoreId: base?.id,
        // Completed (and brand-new) sessions must keep an end time.
        requireEnd: base === null || base.end !== null,
      })
      if (problem) return fail(problem.message)
      const next = applyFields(base, fields, now)
      try {
        await putSession(next)
      } catch {
        return fail(STORAGE_ERROR)
      }
      upsert(next)
      return ok(next)
    },
    [sessions, upsert],
  )

  const updateSession = useCallback(
    async (id: string, fields: SessionFields) => {
      const base = sessions.find((s) => s.id === id)
      if (!base) return fail('That session no longer exists.')
      return save(base, fields)
    },
    [sessions, save],
  )

  const addSession = useCallback(
    (fields: SessionFields) => save(null, fields),
    [save],
  )

  const setDescription = useCallback(
    async (id: string, description: string): Promise<Result> => {
      const base = sessions.find((s) => s.id === id)
      if (!base) return fail('That session no longer exists.')
      const next = {
        ...base,
        description: description.trim(),
        updatedAt: new Date().toISOString(),
      }
      try {
        await putSession(next)
      } catch {
        return fail(STORAGE_ERROR)
      }
      upsert(next)
      return ok(undefined)
    },
    [sessions, upsert],
  )

  const deleteSession = useCallback(async (id: string): Promise<Result> => {
    try {
      await deleteSessionById(id)
    } catch {
      return fail(STORAGE_ERROR)
    }
    setSessions((prev) => prev.filter((s) => s.id !== id))
    return ok(undefined)
  }, [])

  const value = useMemo<SessionsApi>(
    () => ({
      sessions,
      active,
      status,
      reload,
      clockIn,
      clockOut,
      updateSession,
      addSession,
      setDescription,
      deleteSession,
    }),
    [
      sessions,
      active,
      status,
      reload,
      clockIn,
      clockOut,
      updateSession,
      addSession,
      setDescription,
      deleteSession,
    ],
  )

  return (
    <SessionsContext.Provider value={value}>{children}</SessionsContext.Provider>
  )
}

export function useSessions(): SessionsApi {
  const ctx = useContext(SessionsContext)
  if (!ctx) throw new Error('useSessions must be used inside SessionsProvider')
  return ctx
}
