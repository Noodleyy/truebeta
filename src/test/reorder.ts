import { screen, waitFor } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { expect } from 'vitest'

/** Moves a row of a list that can be put in order to the top, with the keyboard. */
export async function moveToTop(user: UserEvent, name: string) {
  screen.getByRole('button', { name: `Drag ${name}` }).focus()
  await user.keyboard('{Enter}')
  // React Aria starts the drag a frame later, and a key pressed before that is lost. It has
  // started once a place to drop has the focus.
  await waitFor(() =>
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^Insert /),
  )
  await user.keyboard('{Home}{Enter}')
}
