import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { WifiOff } from 'lucide-react'
import { cx } from './ui.tsx'
import { MiniPlayer } from './MiniPlayer.tsx'
import { TabIcon, TABS } from './TabIcons.tsx'
import { useOnline } from '../hooks/useStore.ts'

/** Bottom tab bar: white, 12 px labels, the active icon sits in a 56 x 30 gold pill. */
function TabBar() {
  return (
    <nav aria-label="Main" className="grid grid-cols-5 border-t border-line bg-surface px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1.5">
      {TABS.map(({ to, label, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('flex min-h-11 flex-col items-center gap-0.5 text-xs', isActive ? 'font-bold text-accent' : 'font-medium text-muted')}>
          {({ isActive }) => (
            <>
              <span className={cx('flex h-[30px] items-center justify-center rounded-full', isActive ? 'w-14 bg-gold-pill text-accent' : 'w-14')}>
                <TabIcon name={label} />
              </span>
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

export default function Layout() {
  const online = useOnline()
  const { pathname } = useLocation()
  // The verse screen and the full player have their own dock; the welcome screen shows nothing else.
  const focused = /^\/(verse|player|welcome)(\/|$)/.test(pathname)

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div className="mx-auto min-h-screen w-full max-w-[480px] bg-bg md:border-x md:border-line">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-on-accent">
        Skip to content
      </a>
      {!online && (
        <div role="status" className="mx-4 mt-3 flex items-center gap-2 rounded-[14px] bg-ink px-3.5 py-2.5 text-sm text-on-ink">
          <WifiOff size={16} aria-hidden /> You are offline. Saved verses still work.
        </div>
      )}

      <main id="main" className={cx('px-4 pt-4', focused ? 'pb-6' : 'pb-40')}>
        <Outlet />
      </main>

      {/* The mini player sits right above the tab bar and follows the reader between pages. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-[480px] flex-col">
        <div className="pointer-events-auto">
          <MiniPlayer />
        </div>
        {!focused && (
          <div className="pointer-events-auto">
            <TabBar />
          </div>
        )}
      </div>
    </div>
  )
}
