import { useEffect, useState } from 'react'

/** True once the service worker has cached the whole app: it only becomes active after that. */
export function useOfflineReady(): boolean {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    // Some browsers leave it out, for example in a private window.
    void navigator.serviceWorker?.ready.then(() => setReady(true))
  }, [])

  return ready
}
