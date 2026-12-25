import { act } from '@testing-library/react'
import { vi } from 'vitest'

/** A browser that hands out wake locks and releases them when the app is hidden. */
export function fakeWakeLock() {
  class Lock extends EventTarget {
    released = false
    release() {
      this.released = true
      held.delete(this)
      this.dispatchEvent(new Event('release'))
      return Promise.resolve()
    }
  }
  const held = new Set<Lock>()
  const request = vi.fn(() => {
    const lock = new Lock()
    held.add(lock)
    return Promise.resolve(lock)
  })
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })
  const setVisibility = async (state: DocumentVisibilityState) => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
    if (state === 'hidden') for (const lock of [...held]) await lock.release()
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
      await Promise.resolve()
    })
  }
  return { held, request, setVisibility }
}
