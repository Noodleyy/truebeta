import { vi } from 'vitest'
import { setVisibility } from './setVisibility.ts'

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
  const releaseAll = async () => {
    for (const lock of [...held]) await lock.release()
  }
  const hideOrShow = (state: DocumentVisibilityState) =>
    setVisibility(state, state === 'hidden' ? releaseAll : undefined)
  return { held, request, setVisibility: hideOrShow }
}
