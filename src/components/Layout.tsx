import { NavLink, Outlet } from 'react-router-dom'
import { CalendarIcon, HomeIcon, InvoiceIcon, SettingsIcon } from './icons'

const tabs = [
  { to: '/', label: 'Home', Icon: HomeIcon },
  { to: '/timesheet', label: 'Timesheet', Icon: CalendarIcon },
  { to: '/invoices', label: 'Invoices', Icon: InvoiceIcon },
  { to: '/settings', label: 'Settings', Icon: SettingsIcon },
]

/**
 * App shell. Bottom tab bar on phones; becomes a left rail on wider screens.
 * Padding uses iOS safe-area insets so nothing hides behind the home indicator.
 */
export function Layout() {
  return (
    <div className="min-h-dvh md:pl-56">
      <main className="mx-auto w-full max-w-xl px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))] md:pb-10 md:pt-10">
        <Outlet />
      </main>

      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-card/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:inset-y-0 md:right-auto md:w-56 md:border-r md:border-t-0 md:pt-10"
      >
        <ul className="mx-auto flex max-w-xl items-stretch justify-around px-2 md:flex-col md:gap-1 md:px-4">
          {tabs.map(({ to, label, Icon }) => (
            <li key={to} className="flex-1 md:flex-none">
              <NavLink
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 rounded-2xl px-3 py-2.5 text-[11px] font-medium transition md:flex-row md:gap-3 md:px-4 md:text-sm ${
                    isActive
                      ? 'text-accent md:bg-accent-soft'
                      : 'text-muted hover:text-ink'
                  }`
                }
              >
                <Icon width={24} height={24} />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
