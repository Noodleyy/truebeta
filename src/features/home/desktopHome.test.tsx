import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { saveRoutine, startRoutine } from '../../test/routineSteps.ts'

const day = 24 * 60 * 60 * 1000

beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }))

const week = () => screen.getByRole('list', { name: 'This week' })
const routines = () => screen.getByRole('list', { name: 'Routines' })
const newRoutine = () => screen.getByRole('link', { name: 'New routine' })
const emptySession = () => screen.getByRole('button', { name: 'Start empty session' })
const saveBackup = () => screen.getByRole('button', { name: 'Save backup' })

/** Whether these stand in this order in the document, which is the order of Tab. */
const inOrder = (...elements: HTMLElement[]) =>
  elements
    .slice(1)
    .every(
      (element, index) =>
        elements[index]!.compareDocumentPosition(element) === Node.DOCUMENT_POSITION_FOLLOWING,
    )

/** Home with a Routine, on a day that the backup notice is due. */
async function homeWithNotice(user: UserEvent) {
  await startRoutine(user, 'Pull day')
  await saveRoutine(user)
  await screen.findByRole('button', { name: 'Start Pull day' })
  vi.setSystemTime(Date.now() + 31 * day)
  await user.click(screen.getByRole('link', { name: 'History' }))
  await user.click(screen.getByRole('link', { name: 'Home' }))
  await screen.findByRole('button', { name: 'Save backup' })
}

describe('Home on desktop', () => {
  it('has the week and then the actions, with their words, after the Routines', async () => {
    const { user } = renderApp('/', { desktop: true })
    await startRoutine(user, 'Pull day')
    await saveRoutine(user)
    await screen.findByRole('button', { name: 'Start Pull day' })

    expect(inOrder(routines(), week(), newRoutine(), emptySession())).toBe(true)
    expect(newRoutine().textContent).toBe('New routine')
    expect(emptySession().textContent).toBe('Start empty session')
  })

  it('has the backup card above both columns', async () => {
    const { user } = renderApp('/', { desktop: true })
    await homeWithNotice(user)

    expect(inOrder(saveBackup(), routines(), week())).toBe(true)
  })

  it('has the empty Home before the week and the actions', async () => {
    renderApp('/', { desktop: true })
    const hologram = await screen.findByRole('link', { name: 'Your first routine' })
    const privacy = await screen.findByText('Everything stays on this device.')

    expect(
      inOrder(
        hologram,
        screen.getByRole('button', { name: 'Open backup' }),
        privacy,
        week(),
        newRoutine(),
        emptySession(),
      ),
    ).toBe(true)
  })

  it('keeps the order of a phone below 1024 px, and what became of the card across it', async () => {
    const { user, resize } = renderApp('/', { desktop: true })
    await homeWithNotice(user)
    await user.click(screen.getByRole('button', { name: 'Dismiss' }))
    const answer = screen.getByText(/You can still save a backup/)

    resize(false)
    await screen.findByRole('list', { name: 'This week' })

    expect(inOrder(week(), answer, routines(), newRoutine(), emptySession())).toBe(true)
    expect(emptySession().textContent).toBe('')
    expect(screen.getByText(/You can still save a backup/)).toBe(answer)

    resize(true)
    await screen.findByRole('list', { name: 'This week' })

    expect(inOrder(answer, routines(), week())).toBe(true)
    expect(screen.getByText(/You can still save a backup/)).toBe(answer)
  })
})
