import { useEffect, useState, type ComponentType } from 'react'
import { NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { initTelegram, getInitData, bindBackButton } from '@/lib/telegram'
import { api, setToken } from '@/lib/api'
import { Reticle } from '@/components/Reticle'
import { Spinner } from '@/components/ui'
import { Toaster } from '@/components/Toaster'
import { GrainOverlay } from '@/components/GrainOverlay'
import { IconToday, IconTrades, IconReview, IconStats } from '@/components/icons'
import { TodayPage } from '@/features/today/TodayPage'
import { LogPage } from '@/features/log/LogPage'
import { TradesPage } from '@/features/trades/TradesPage'
import { TradeDetailPage } from '@/features/trades/TradeDetailPage'
import { ReviewPage } from '@/features/review/ReviewPage'
import { StatsPage } from '@/features/stats/StatsPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { LandingPage } from '@/features/landing/LandingPage'

type AuthState = 'loading' | 'ready' | 'no-telegram' | 'auth-failed'

// top-level tab routes show the bottom nav; everything else gets a Back button
const TOP_LEVEL = new Set(['/', '/trades', '/log', '/review', '/stats'])

export default function App() {
  const [auth, setAuth] = useState<AuthState>('loading')

  useEffect(() => {
    initTelegram()
    const initData = getInitData()
    if (!initData) {
      // Opened outside Telegram (e.g. visiting the URL in a browser) → marketing page.
      setAuth('no-telegram')
      return
    }
    api
      .auth(initData)
      .then((res) => {
        setToken(res.token)
        setAuth('ready')
      })
      .catch(() => setAuth('auth-failed'))
  }, [])

  if (auth === 'loading') return <Spinner label="Verifying…" />
  if (auth === 'no-telegram') return <LandingPage />
  if (auth === 'auth-failed') return <AuthError />

  return (
    <div
      className="mx-auto flex min-h-full max-w-md flex-col"
      style={{ paddingTop: 'var(--safe-top)', paddingBottom: 'calc(var(--safe-bottom) + 72px)' }}
    >
      <GrainOverlay />
      <Toaster />
      <Main />
      <BottomNav />
    </div>
  )
}

function Main() {
  const location = useLocation()
  const navigate = useNavigate()

  // Telegram BackButton on sub-pages (e.g. /trades/:id, /settings)
  useEffect(() => {
    if (TOP_LEVEL.has(location.pathname)) return
    return bindBackButton(() => navigate(-1))
  }, [location.pathname, navigate])

  return (
    <main className="flex-1 px-4 pt-3">
      {/* keyed by path so each navigation replays the entrance animation */}
      <div key={location.pathname} className="animate-page">
        <Routes location={location}>
          <Route path="/" element={<TodayPage />} />
          <Route path="/log" element={<LogPage />} />
          <Route path="/trades" element={<TradesPage />} />
          <Route path="/trades/:id" element={<TradeDetailPage />} />
          <Route path="/review" element={<ReviewPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </div>
    </main>
  )
}

function AuthError() {
  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-4 px-8 text-center">
      <Reticle size={48} />
      <h1 className="font-display text-xl text-ink">Couldn’t sign you in</h1>
      <p className="text-sm text-ink-dim">
        Telegram’s signed payload was rejected. Close and re-open Cockpit from the bot’s menu button.
      </p>
    </div>
  )
}

type Tab = { to: string; label: string; end: boolean; cta?: boolean; Icon?: ComponentType<{ size?: number }> }
const TABS: Tab[] = [
  { to: '/', label: 'Today', end: true, Icon: IconToday },
  { to: '/trades', label: 'Trades', end: false, Icon: IconTrades },
  { to: '/log', label: 'Log', end: false, cta: true },
  { to: '/review', label: 'Review', end: false, Icon: IconReview },
  { to: '/stats', label: 'Stats', end: false, Icon: IconStats },
]

function BottomNav() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t border-border bg-bg/90 backdrop-blur"
      style={{ paddingBottom: 'var(--safe-bottom)' }}
    >
      <div className="grid grid-cols-5">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              [
                'relative flex flex-col items-center gap-1 py-2.5 text-[11px] transition',
                t.cta ? 'text-gold' : isActive ? 'text-gold' : 'text-ink-faint',
              ].join(' ')
            }
          >
            {({ isActive }) => (
              <>
                {!t.cta && isActive && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-full bg-gold" />
                )}
                {t.cta ? (
                  <span className="-mt-3 flex h-11 w-11 items-center justify-center rounded-full border border-gold-dim bg-surface shadow-lg">
                    <Reticle size={22} />
                  </span>
                ) : (
                  t.Icon && <t.Icon size={22} />
                )}
                <span>{t.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
