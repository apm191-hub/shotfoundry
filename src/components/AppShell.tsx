import { CircleCheck, Plus, Share2, Target, TrendingUp, type LucideIcon } from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router'
import { cx } from '../lib/cx'
import { formatMetric } from '../lib/metrics'
import type { Shot } from '../lib/shotModel'
import { useShots } from '../state/shotStore'
import { AddShotDialog } from './AddShotDialog'
import { ShareDialog } from './ShareDialog'
import { Logo } from './Logo'

const PAGES: { to: string; label: string; icon: LucideIcon; end: boolean }[] = [
  { to: '/', label: 'Latest shot', icon: Target, end: true },
  { to: '/performance', label: 'Performance', icon: TrendingUp, end: false },
]

const TOAST_MS = 5000

function PageLoading() {
  return (
    <div aria-busy="true" className="space-y-4">
      <p className="sr-only">Loading</p>
      <div className="skeleton h-28 rounded-3xl" />
      <div className="skeleton h-72 rounded-3xl" />
    </div>
  )
}

/** The frame around every page: brand, navigation, and the add-shot button. */
export function AppShell() {
  const { added, addShot } = useShots()
  const [adding, setAdding] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const navigationType = useNavigationType()

  // A new page starts at the top. Going back keeps the browser's own position.
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
  }, [pathname, navigationType])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [toast])

  const handleAnalyzed = (shot: Shot) => {
    const addedShot = addShot(shot)
    setAdding(false)
    navigate('/')
    window.scrollTo(0, 0)
    setToast({ id: addedShot.timestamp, text: `Shot ${addedShot.number} analyzed: ${formatMetric('velocity', addedShot.speedMph)}` })
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only rounded-full bg-volt px-4 py-2 text-sm font-semibold text-on-volt focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-1">
            <Link to="/" className="flex items-center gap-2.5 rounded-lg">
              <Logo className="size-8" />
              <span className="font-display text-lg font-semibold tracking-tight">ShotFoundry</span>
            </Link>
          </div>

          <nav aria-label="Main" className="hidden rounded-full border border-line bg-surface/80 p-1 md:flex">
            {PAGES.map((page) => (
              <NavLink
                key={page.to}
                to={page.to}
                end={page.end}
                className={({ isActive }) =>
                  cx(
                    'flex min-h-9 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors',
                    isActive ? 'bg-white/10 text-ink' : 'text-ink-2 hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <page.icon aria-hidden className={cx('size-4', isActive && 'text-volt')} />
                    {page.label}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="flex flex-1 justify-end">
            <button
              type="button"
              onClick={() => setSharing(true)}
              className="flex min-h-9 items-center gap-2 rounded-full border border-line px-3 text-xs font-medium text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
            >
              <Share2 aria-hidden className="size-3.5" />
              Share
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-40 sm:px-6 md:pt-10 md:pb-28 lg:px-8">
        <Suspense fallback={<PageLoading />}>
          <Outlet />
        </Suspense>
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.06] bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-2">
          {PAGES.map((page) => (
            <NavLink
              key={page.to}
              to={page.to}
              end={page.end}
              className={({ isActive }) =>
                cx(
                  'flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors',
                  isActive ? 'text-volt' : 'text-ink-3',
                )
              }
            >
              <page.icon aria-hidden className="size-5" />
              {page.label}
            </NavLink>
          ))}
        </div>
      </nav>

      <button
        type="button"
        onClick={() => setAdding(true)}
        aria-label="Add a shot"
        title="Add a shot"
        className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 grid size-14 place-items-center rounded-full bg-volt text-on-volt shadow-[0_10px_32px_rgb(198_241_53/0.35)] transition hover:scale-105 hover:bg-volt-deep active:scale-95 sm:right-6 md:right-8 md:bottom-8 md:size-16"
      >
        <Plus aria-hidden className="size-7" strokeWidth={2.5} />
      </button>

      {/* Beside the add button on phones, so it never covers the headline. Top center on wider screens. */}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex pr-24 pl-4 md:top-20 md:bottom-auto md:justify-center md:px-4"
      >
        {toast ? (
          <p
            key={toast.id}
            className="flex animate-rise items-center gap-2 rounded-full border border-volt/40 bg-raised py-2 pr-4 pl-3 text-sm font-medium shadow-[0_12px_40px_rgb(0_0_0/0.5)]"
          >
            <CircleCheck aria-hidden className="size-4 text-volt" />
            {toast.text}
          </p>
        ) : null}
      </div>

      <ShareDialog open={sharing} onClose={() => setSharing(false)} />
      <AddShotDialog
        open={adding}
        onClose={() => setAdding(false)}
        onAnalyzed={handleAnalyzed}
        replaces={added !== null}
      />
    </div>
  )
}
