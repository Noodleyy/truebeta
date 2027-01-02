import { act, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { App } from '../app/App.tsx'
import { desktopQuery, largeRestTimerQuery } from '../ui/useDesktop.ts'

/**
 * The main test seam: the whole app at a URL, operated as an athlete would. jsdom is a phone unless
 * `desktop` is asked for, and `resize` then moves the window across 1024 px.
 */
export function renderApp(path = '/', { desktop = false } = {}) {
  const resize = desktop ? stubWidth() : undefined
  window.history.replaceState(null, '', path)
  return {
    user: userEvent.setup(),
    resize: (wide: boolean) => act(() => resize?.(wide)),
    ...render(<App />),
  }
}

/** A window of desktop width, and high. Other media queries are left as they were. */
function stubWidth() {
  const others = window.matchMedia.bind(window)
  const listeners = new Set<() => void>()
  let wide = true
  vi.stubGlobal('matchMedia', (query: string) =>
    query === desktopQuery || query === largeRestTimerQuery
      ? {
          get matches() {
            return wide
          },
          addEventListener: (_: string, listener: () => void) => listeners.add(listener),
          removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
        }
      : others(query),
  )
  return (next: boolean) => {
    wide = next
    for (const listener of listeners) listener()
  }
}
