import { useEffect } from 'react'
import { busyLock } from './useBusy.ts'

/** How often to look for a waiting version, and for whether the other tabs are done. */
const pollEveryMs = 1000

/**
 * Lets a waiting version take over as soon as no tab is busy. Applying it reloads every tab, so only
 * for a page where nothing is being done, such as Home.
 */
export function useApplyUpdate() {
  useEffect(() => {
    const { serviceWorker, locks } = navigator
    // Without either, the new version takes over once every tab is closed.
    if (!serviceWorker || !locks) return
    let timer: number | undefined
    let stopped = false
    let release = () => {}

    const attempt = async () => {
      const registration = await serviceWorker.getRegistration()
      // Without an active worker this is the first install, which takes over by itself.
      if (registration?.active && registration.waiting && !stopped) {
        // Never queued: a queued request would hold up tabs that become busy in the meantime.
        await locks.request(busyLock, { ifAvailable: true }, async (lock) => {
          // Read again: a newer version may have replaced the one that was waiting.
          const { waiting } = registration
          if (!lock || !waiting || stopped) return
          waiting.postMessage({ type: 'SKIP_WAITING' })
          // Held until the reload or until this tab leaves Home, so that no other tab applies it too.
          await new Promise<void>((resolve) => {
            release = resolve
          })
        })
      }
      if (!stopped) timer = window.setTimeout(() => void attempt(), pollEveryMs)
    }
    void attempt()

    return () => {
      stopped = true
      window.clearTimeout(timer)
      release()
    }
  }, [])
}
