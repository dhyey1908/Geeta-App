import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { Bookmark, BookOpen, Compass, House, Search, Settings, WifiOff } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cx } from './ui.tsx'
import { useOnline } from '../hooks/useStore.ts'
import { SANSKRIT_LABELS as SA } from '@shared/sanskrit.ts'

const NAV: Array<{ to: string; label: string; icon: LucideIcon; end?: boolean }> = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/read', label: 'Read', icon: BookOpen },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/saved', label: 'Saved', icon: Bookmark },
  { to: '/settings', label: 'Settings', icon: Settings },
]

function Brand() {
  return (
    <Link to="/" className="flex min-h-11 items-center gap-2" aria-label="Gita Saarthi home">
      <img src="/icon-192.png" alt="" width={28} height={28} className="h-7 w-7 rounded-md" aria-hidden />
      <span className="font-deva text-xl font-semibold text-fg">{SA.appName}</span>
    </Link>
  )
}

export default function Layout() {
  const online = useOnline()
  const { pathname } = useLocation()
  // Chapter and verse screens use their own contextual header on phones (see ContextHeader).
  // On phones the tab roots show their title in the app bar (design) instead of the brand mark.
  const tabTitle = NAV.find((n) => !n.end && (pathname === n.to || (n.to === '/saved' && pathname.startsWith('/saved/'))))?.label
  const contextual =/^\/(chapter|verse)\//.test(pathname)

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div className={cx('min-h-screen md:pb-0', contextual ? 'pb-8' : 'pb-24')}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-on-accent">
        Skip to content
      </a>
      <header className={cx('sticky top-0 z-30 border-b border-line bg-bg', contextual && 'max-md:hidden')}>
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-5">
          {tabTitle ? (
            <>
              <span aria-hidden className="font-serif text-xl font-semibold text-fg md:hidden">{tabTitle}</span>
              <div className="max-md:hidden">
                <Brand />
              </div>
            </>
          ) : (
            <Brand />
          )}
          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cx(
                    'flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors',
                    isActive ? 'bg-accent-soft text-accent' : 'text-muted hover:text-fg',
                  )
                }
              >
                <Icon size={18} aria-hidden />
                {label}
              </NavLink>
            ))}
          </nav>
          <Link to="/search" aria-label="Search" className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-alt">
            <Search size={22} strokeWidth={1.75} aria-hidden />
          </Link>
        </div>
      </header>
      {!online && (
        <div role="status" className="flex items-center justify-center gap-2 bg-surface-alt px-4 py-1.5 text-xs font-semibold text-accent">
          <WifiOff size={14} aria-hidden /> You are offline. Downloaded and previously read verses are still available.
        </div>
      )}

      <main id="main" className="mx-auto max-w-5xl px-5 pb-6 pt-6 sm:pt-8">
        <Outlet />
      </main>

      <nav aria-label="Primary" className={cx('pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface md:hidden', contextual && 'hidden')}>
        <ul className="mx-auto grid max-w-lg grid-cols-5 px-2 py-1">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) => cx('flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-medium', isActive ? 'text-accent' : 'text-muted')}
              >
                {({ isActive }) => (
                  <>
                    <Icon size={22} strokeWidth={1.75} fill={isActive ? 'currentColor' : 'none'} aria-hidden />
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
