import { useEffect } from 'react'

/**
 * Keeps the screen on while `active`. The browser can drop the lock, when the app is hidden and
 * also while it shows, so it is asked for again. A refusal is not asked about again until the app
 * comes back into view.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    let lock: WakeLockSentinel | undefined
    let asking = false
    let over = false
    const ask = async () => {
      if (over || document.visibilityState !== 'visible' || asking || lock?.released === false)
        return
      asking = true
      try {
        // Also throws in a browser without wake locks.
        const given = await navigator.wakeLock.request('screen')
        if (over) await given.release()
        else {
          lock = given
          // Once per lock: a refusal gives none, so this cannot go round and round.
          given.addEventListener('release', askAgain, { once: true })
        }
      } catch {
        // Refused: the screen switches off as it always does.
      } finally {
        asking = false
      }
    }
    function askAgain() {
      void ask()
    }
    askAgain()
    document.addEventListener('visibilitychange', askAgain)
    return () => {
      over = true
      document.removeEventListener('visibilitychange', askAgain)
      lock?.release().catch(() => {})
    }
  }, [active])
}
