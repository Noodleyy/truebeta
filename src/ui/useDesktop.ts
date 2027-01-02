import { useCallback, useSyncExternalStore } from 'react'

/** The width of Tailwind's `lg`, so that what React renders and what CSS lays out agree. */
export const desktopQuery = '(min-width: 64rem)'
/** The desktop layout in a window that is high enough for the large Rest timer. */
export const largeRestTimerQuery = '(width >= 64rem) and (height > 50rem)'
/** A phone that the logging screen needs its compact form on, also while not resting. */
const shortPhoneQuery = '(max-height: 45rem) and (width < 64rem)'

function useMediaQuery(query: string) {
  const media = useCallback(() => window.matchMedia?.(query), [query])
  const subscribe = useCallback(
    (listener: () => void) => {
      const list = media()
      list?.addEventListener?.('change', listener)
      return () => list?.removeEventListener?.('change', listener)
    },
    [media],
  )
  return useSyncExternalStore(subscribe, () => media()?.matches === true)
}

/**
 * Whether the window has the desktop layout. For what differs in content only: widths, columns and
 * hover are CSS. Swap no screen on it, which would drop what the athlete was doing.
 */
export const useDesktop = () => useMediaQuery(desktopQuery)

/** Whether the Rest timer has room to be large (docs/screens.md). For what differs in content only. */
export const useLargeRestTimer = () => useMediaQuery(largeRestTimerQuery)

/** Whether the window is a short phone (docs/screens.md). For what differs in content only. */
export const useShortPhone = () => useMediaQuery(shortPhoneQuery)
