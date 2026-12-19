import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { loadSettings, saveSettings } from '../lib/dataRepo'
import { DEFAULT_SETTINGS, type Settings, type Theme } from '../lib/settings'

type Status = 'loading' | 'ready' | 'error'

const SAVE_ERROR =
  'We couldn’t save your settings to this device. Your last change may not be kept. Please try again.'

interface SettingsApi {
  settings: Settings
  status: Status
  /** Set when the most recent save failed; cleared by the next successful save. */
  saveError: string | null
  /** Apply a change and save it. Ignored until settings have loaded. */
  update: (recipe: (current: Settings) => Settings) => void
  reload: () => Promise<void>
}

const SettingsContext = createContext<SettingsApi | null>(null)

const THEME_KEY = 'tt-theme'
const THEME_COLORS = { light: '#fafaf9', dark: '#0c0a09' }

/** Applies the theme to the page. Also mirrors it to localStorage for the pre-paint script in index.html. */
function applyTheme(theme: Theme) {
  const dark =
    theme === 'dark' ||
    (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? THEME_COLORS.dark : THEME_COLORS.light)
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [status, setStatus] = useState<Status>('loading')
  const [saveError, setSaveError] = useState<string | null>(null)

  // The newest settings, readable synchronously so rapid edits build on each other.
  const latest = useRef(settings)
  // Saves run one after another so an older write can never land after a newer one.
  const writeChain = useRef<Promise<void>>(Promise.resolve())

  const reload = useCallback(async () => {
    try {
      const loaded = await loadSettings()
      latest.current = loaded
      setSettings(loaded)
      setStatus('ready')
    } catch {
      setStatus((s) => (s === 'ready' ? 'ready' : 'error'))
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const update = useCallback(
    (recipe: (current: Settings) => Settings) => {
      // Never write defaults over real settings we failed to read.
      if (status !== 'ready') return
      const next = recipe(latest.current)
      latest.current = next
      setSettings(next)
      writeChain.current = writeChain.current
        .then(() => saveSettings(next))
        .then(() => setSaveError(null))
        .catch(() => setSaveError(SAVE_ERROR))
    },
    [status],
  )

  const theme = settings.app.theme
  useEffect(() => {
    applyTheme(theme)
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      // Private mode etc.: the theme still works, it just may flash on load.
    }
    if (theme !== 'system') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system')
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [theme])

  const value = useMemo(
    () => ({ settings, status, saveError, update, reload }),
    [settings, status, saveError, update, reload],
  )
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings(): SettingsApi {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider')
  return ctx
}
