import { screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { storeExercises } from '../../test/storedData.ts'

const record = { createdAt: 1, updatedAt: 1, deletedAt: null }
const button = (name: string | RegExp) => screen.queryByRole('button', { name })

/** Logs a Session of one stored Exercise, reached from an empty one. */
async function logging(stretch?: string) {
  await storeExercises([
    { ...record, id: 'e', name: 'My own name', measureType: 'reps', ...(stretch && { stretch }) },
  ])
  const app = renderApp()
  await app.user.click(await screen.findByRole('button', { name: 'Start empty session' }))
  await app.user.click(await screen.findByRole('button', { name: /^My own name/ }))
  await screen.findByRole('heading', { level: 1, name: 'My own name' })
  await screen.findByRole('button', { name: 'Log set' })
  return app
}

it('explains a stretch while logging, also after it was renamed', async () => {
  const { user } = await logging('pancake-good-morning')
  const info = await screen.findByRole('button', { name: 'How to do Pancake good morning' })
  await user.click(info)

  const sheet = within(screen.getByRole('dialog', { name: 'Pancake good morning' }))
  expect(sheet.getByText('Sit with your legs wide and lean forward.')).toBeDefined()
  expect(sheet.getByText('Stretches:')).toBeDefined()
  expect(sheet.getByText('the inside and back of your legs')).toBeDefined()
  expect(sheet.getByText('Works:')).toBeDefined()
  expect(sheet.getByText('You need:')).toBeDefined()
  expect(sheet.getAllByRole('listitem')).toHaveLength(4)
  expect(sheet.getByText('Good to know:')).toBeDefined()
  expect(sheet.getByText(/Then straight arm lifts fit better/)).toBeDefined()

  await user.click(sheet.getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(info)
})

it('has no explanation for an Exercise that is not a stretch', async () => {
  await logging()
  expect(button(/^How to do/)).toBeNull()
})

// jsdom cannot draw, as a device without WebGL. The figure itself is tried in a browser.
it('shows the text alone when the device cannot draw the figure', async () => {
  const { user } = await logging('pancake-good-morning')
  await user.click(await screen.findByRole('button', { name: 'How to do Pancake good morning' }))

  const sheet = within(screen.getByRole('dialog'))
  expect(sheet.queryByRole('img')).toBeNull()
  expect(sheet.getAllByRole('button').map((each) => each.getAttribute('aria-label'))).toEqual([
    'Close',
  ])
  expect(sheet.getByText('Stretches:')).toBeDefined()
})
