import { useEffect, useState } from 'react'

/** Now, as of opening Home or coming back to the app: nothing changes while the athlete looks. */
export function useTimeOfVisit() {
  const [time, setTime] = useState(() => Date.now())

  useEffect(() => {
    const look = () => {
      if (document.visibilityState === 'visible') setTime(Date.now())
    }
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])

  return time
}
