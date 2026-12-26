import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

export async function startRoutine(user: UserEvent, name: string) {
  await user.click(screen.getByRole('link', { name: 'New routine' }))
  await user.type(await screen.findByRole('textbox', { name: 'Name' }), name)
}

export async function addNewExercise(user: UserEvent, name: string, measure: 'Reps' | 'Seconds') {
  await user.click(screen.getByRole('button', { name: 'Add exercise' }))
  // A dialog on a phone, the panel beside the draft on desktop.
  const sheet =
    screen.queryByRole('dialog', { name: 'Add exercise' }) ??
    screen.getByRole('region', { name: 'Editing' })
  await user.type(within(sheet).getByRole('textbox', { name: 'New exercise' }), name)
  await user.click(within(sheet).getByRole('radio', { name: measure }))
  await user.click(within(sheet).getByRole('button', { name: 'Create exercise' }))
  await screen.findByRole('button', { name: new RegExp(`^${name}`) })
}

export async function saveRoutine(user: UserEvent) {
  await user.click(screen.getByRole('button', { name: 'Save routine' }))
}
