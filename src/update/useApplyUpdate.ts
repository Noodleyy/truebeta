import { useEffect } from 'react'
import { busyLock } from './useBusy.ts'

/** How often to look for a waiting version, and for whether the other tabs are done. */
const retryAfter = 1000

/**
 * Lets a waiting version take over as soon as no tab is busy. For Home only: applying it reloads
 * every tab.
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
      const waiting = registration?.active ? registration.waiting : null
      if (waiting && !stopped) {
        // Never queued: a queued request would hold up tabs that become busy in the meantime.
        await locks.request(busyLock, { ifAvailable: true }, async (lock) => {
          if (!lock || stopped) return
          waiting.postMessage({ type: 'SKIP_WAITING' })
          // Held until the reload, so that no tab gets busy in between.
          await new Promise<void>((resolve) => {
            release = resolve
          })
        })
      }
      if (!stopped) timer = window.setTimeout(() => void attempt(), retryAfter)
    }
    void attempt()

    return () => {
      stopped = true
      window.clearTimeout(timer)
      release()
    }
  }, [])
}
