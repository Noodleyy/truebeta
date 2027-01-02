// First, so that Dexie finds IndexedDB when it is imported.
import 'fake-indexeddb/auto'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { db } from '../data/db.ts'
import { desktopQuery, largeRestTimerQuery } from '../ui/useDesktop.ts'

// The waits of Testing Library give up after 1 s by default. A screen of the whole app can take
// longer than that on a busy machine (testTimeout in vite.config.ts is long for the same reason).
configure({ asyncUtilTimeout: 5_000 })

// jsdom has no modal dialogs. Just enough of the browser's behaviour for the tests; Playwright
// covers the real thing (Escape, focus, the backdrop).
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.open = true
}
HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
  if (!this.open) return
  this.open = false
  queueMicrotask(() => this.dispatchEvent(new Event('close')))
}

// jsdom's window is 1024 px wide, which would be desktop. The tests are a phone unless one asks for
// more (renderApp).
const matchMedia = window.matchMedia.bind(window)
window.matchMedia = (query) =>
  matchMedia(query === desktopQuery || query === largeRestTimerQuery ? 'not all' : query)

beforeEach(async () => {
  await db.delete()
  await db.open()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
  for (const name of Object.keys(document.documentElement.dataset)) {
    delete document.documentElement.dataset[name]
  }
})
