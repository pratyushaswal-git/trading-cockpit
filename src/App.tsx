import { useEffect, useState } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { initTelegram, getInitData } from '@/lib/telegram'
import { api, setToken } from '@/lib/api'
import { Reticle } from '@/components/Reticle'
import { Spinner } from '@/components/ui'
import { TodayPage } from '@/features/today/TodayPage'
import { LogPage } from '@/features/log/LogPage'
import { TradesPage } from '@/features/trades/TradesPage'
import { TradeDetailPage } from '@/features/trades/TradeDetailPage'
import { ReviewPage } from '@/features/review/ReviewPage'
import { StatsPage } from '@/features/stats/StatsPage'
import { SettingsPage } from '@/features/settings/SettingsPage'

type AuthState = 'loading' | 'ready' | 'error'

export default function App() {
  const [auth, setAuth] = useState<AuthState>('loading')

  useEffect(() => {
    initTelegram()
    const initData = getInitData()
    if (!initData) {
      setAuth('error')
      return
    }
    api
      .auth(initData)
      .then((res) => {
        setToken(res.token)
        setAuth('ready')
      })
      .catch(() => setAuth('error'))
  }, [])

  if (auth === 'loading') return <Spinner label="Verifying…" />
  if (auth === 'error') return <AuthError />

  return (
    <div
      className="mx-auto flex min-h-full max-w-md flex-col"
      style={{ paddingTop: 'var(--safe-top)', paddingBottom: 'calc(var(--safe-bottom) + 72px)' }}
    >
      <Main />
      <BottomNav />
    </div>
  )
}

function Main() {
  const location = useLocation()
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
      <h1 className="font-display text-xl text-ink">Open Cockpit inside Telegram</h1>
      <p className="text-sm text-ink-dim">
        This Mini App authenticates with Telegram. Launch it from the bot’s menu button to sign in.
      </p>
    </div>
  )
}

const TABS = [
  { to: '/', label: 'Today', end: true },
  { to: '/trades', label: 'Trades', end: false },
  { to: '/log', label: 'Log', end: false, cta: true },
  { to: '/review', label: 'Review', end: false },
  { to: '/stats', label: 'Stats', end: false },
]

function BottomNav() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-10 mx-auto max-w-md border-t border-border bg-bg/90 backdrop-blur"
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
                'flex flex-col items-center gap-1 py-3 text-xs transition',
                t.cta ? 'text-gold' : isActive ? 'text-ink' : 'text-ink-faint',
              ].join(' ')
            }
          >
            {t.cta ? <Reticle size={22} /> : <span className="h-[22px]">●</span>}
            <span>{t.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
