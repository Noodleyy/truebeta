import { useEffect } from 'react'

/** Asks for a new version when the app opens and when it returns to the foreground. */
export function useCheckForUpdates() {
  useEffect(() => {
    const check = () => {
      if (document.visibilityState !== 'visible') return
      void navigator.serviceWorker
        ?.getRegistration()
        .then((registration) => registration?.update())
        // Offline: the next check finds it.
        .catch(() => {})
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])
}
