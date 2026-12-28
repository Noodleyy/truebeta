import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

/** Moves a row of a list that can be put in order to the top, with "Move up". */
export async function moveToTop(user: UserEvent, name: string) {
  const handle = screen.getByRole('button', { name: `Move ${name}` })
  await user.click(handle)
  const up = screen.getByRole('button', { name: 'Move up' })
  while (up.getAttribute('aria-disabled') !== 'true') await user.click(up)
  await user.click(handle)
}
