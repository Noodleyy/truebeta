import { useEffect, useState } from 'react'

/**
 * The time, followed while something runs since `since`. A timer works out the rest from it, so it
 * is also right after the phone was locked.
 */
export function useNow(since: number | undefined) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (since === undefined) return
    const look = () => setNow(Date.now())
    // At once, for a timer that is brought back.
    const first = setTimeout(look)
    const every = setInterval(look, 250)
    document.addEventListener('visibilitychange', look)
    return () => {
      clearTimeout(first)
      clearInterval(every)
      document.removeEventListener('visibilitychange', look)
    }
  }, [since])

  return now
}
