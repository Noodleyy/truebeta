import { act } from '@testing-library/react'
import { vi } from 'vitest'

/** Hides the app or brings it back, as the browser does. `first` is what it does before it says so. */
export async function setVisibility(
  state: DocumentVisibilityState,
  first?: () => Promise<unknown>,
) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
  await first?.()
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'))
    await Promise.resolve()
  })
}
