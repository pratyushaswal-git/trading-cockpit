/**
 * Thin wrapper over the Telegram WebApp global (telegram-web-app.js, loaded in
 * index.html). We deliberately drive our own dark brand and only borrow the
 * safe-area insets + haptics from Telegram — not its theme. initData is the
 * signed launch payload the server verifies.
 */

interface TelegramWebApp {
  initData: string
  ready: () => void
  expand: () => void
  colorScheme: 'light' | 'dark'
  contentSafeAreaInset?: { top: number; bottom: number; left: number; right: number }
  safeAreaInset?: { top: number; bottom: number; left: number; right: number }
  setHeaderColor?: (color: string) => void
  setBackgroundColor?: (color: string) => void
  MainButton: {
    setText: (t: string) => void
    show: () => void
    hide: () => void
    enable: () => void
    disable: () => void
    onClick: (cb: () => void) => void
    offClick: (cb: () => void) => void
    showProgress: (leaveActive?: boolean) => void
    hideProgress: () => void
  }
  BackButton: {
    show: () => void
    hide: () => void
    onClick: (cb: () => void) => void
    offClick: (cb: () => void) => void
  }
  HapticFeedback: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void
    selectionChanged: () => void
  }
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp }
  }
}

export function getWebApp(): TelegramWebApp | null {
  return window.Telegram?.WebApp ?? null
}

/** Returns initData for server auth. In dev (outside Telegram) this is ''. */
export function getInitData(): string {
  return getWebApp()?.initData ?? ''
}

/** Call once on app mount: ready + expand + paint our brand chrome + safe areas. */
export function initTelegram(): void {
  const wa = getWebApp()
  if (!wa) return
  wa.ready()
  wa.expand()
  wa.setHeaderColor?.('#0a0c10')
  wa.setBackgroundColor?.('#0a0c10')

  const inset = wa.contentSafeAreaInset ?? wa.safeAreaInset
  if (inset) {
    document.documentElement.style.setProperty('--safe-top', `${inset.top}px`)
    document.documentElement.style.setProperty('--safe-bottom', `${inset.bottom}px`)
  }
}

export const haptics = {
  impact: (style: 'light' | 'medium' | 'heavy' = 'light') =>
    getWebApp()?.HapticFeedback.impactOccurred(style),
  success: () => getWebApp()?.HapticFeedback.notificationOccurred('success'),
  warning: () => getWebApp()?.HapticFeedback.notificationOccurred('warning'),
  error: () => getWebApp()?.HapticFeedback.notificationOccurred('error'),
  select: () => getWebApp()?.HapticFeedback.selectionChanged(),
}
