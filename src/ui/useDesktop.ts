import { useSyncExternalStore } from 'react'

/** The width of Tailwind's `lg`, so that what React renders and what CSS lays out agree. */
export const desktopQuery = '(min-width: 64rem)'
const media = () => window.matchMedia?.(desktopQuery)

function subscribe(listener: () => void) {
  const query = media()
  query?.addEventListener?.('change', listener)
  return () => query?.removeEventListener?.('change', listener)
}

/**
 * Whether the window has the desktop layout. For what differs in content only: widths, columns and
 * hover are CSS. Swap no screen on it, which would drop what the athlete was doing.
 */
export const useDesktop = () => useSyncExternalStore(subscribe, () => media()?.matches === true)
