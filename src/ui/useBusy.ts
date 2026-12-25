import { useEffect } from 'react'

/** Shared by every busy tab, and asked for exclusively by the one that applies an update. */
export const busyLock = 'busy'

/**
 * Says that this tab must not be reloaded while the caller is on screen, so a new version waits
 * (docs/first-run-install-update.md).
 */
export function useBusy() {
  useEffect(() => {
    let release = () => {}
    const released = new Promise<void>((resolve) => {
      release = resolve
    })
    // Without Web Locks nothing applies an update either, see useApplyUpdate.
    void navigator.locks?.request(busyLock, { mode: 'shared' }, () => released)
    return release
  }, [])
}
