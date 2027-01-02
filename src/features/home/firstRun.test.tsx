import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import sample from '../../test/fixtures/export-v1.json' with { type: 'json' }
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'
import { addingDone } from '../../test/routineSteps.ts'

const hologram = () => screen.queryByRole('link', { name: 'Your first routine' })
const openBackup = () => screen.queryByRole('button', { name: 'Open backup' })
const staysHere = () => screen.queryByText('Everything stays on this device.')

async function makeRoutine(user: UserEvent) {
  await startRoutine(user, 'Pull day')
  await addNewExercise(user, 'Pull-up', 'Reps')
  await saveRoutine(user)
  await screen.findByRole('list', { name: 'Routines' })
}

describe('Home without Routines', () => {
  it('shows the hologram, a way to open a backup, and that everything stays here', async () => {
    const { user } = renderApp('/')

    await screen.findByRole('link', { name: 'Your first routine' })
    expect(openBackup()).not.toBeNull()
    await waitFor(() => expect(staysHere()).not.toBeNull())

    await user.click(screen.getByRole('link', { name: 'Your first routine' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'New routine' })).toBeDefined()
  })

  it('drops all three once there is a Routine', async () => {
    const { user } = renderApp('/')

    await makeRoutine(user)

    await waitFor(() => expect(hologram()).toBeNull())
    await waitFor(() => expect(openBackup()).toBeNull())
    await waitFor(() => expect(staysHere()).toBeNull())
  })

  it('drops the lock line, not the hologram, once there is a Session without a Routine', async () => {
    const { user } = renderApp('/')
    await user.click(screen.getByRole('button', { name: 'Start empty session' }))
    await user.click(await screen.findByRole('textbox', { name: 'New exercise' }))
    await user.keyboard('Plank')
    await user.click(screen.getByRole('radio', { name: 'Seconds' }))
    await user.click(screen.getByRole('button', { name: 'Create exercise' }))
    await addingDone()
    await user.click(await screen.findByRole('button', { name: 'Log set' }))
    // Its only Set: on to the summary, which would take back a move made before that.
    await screen.findByRole('textbox', { name: 'Note' })

    await user.click(screen.getByRole('link', { name: 'Home' }))

    await screen.findByRole('link', { name: 'Continue' })
    await screen.findByRole('link', { name: 'Your first routine' })
    await waitFor(() => expect(staysHere()).toBeNull())
  })

  it('keeps saying what became of the backup after it brought Routines', async () => {
    const { user } = renderApp('/')
    const file = new File([JSON.stringify(sample)], 'backup.json', { type: 'application/json' })
    await screen.findByRole('link', { name: 'Your first routine' })

    await user.upload(screen.getByLabelText('Backup file'), file)
    const sheet = await screen.findByRole('dialog', { name: 'Open backup' })
    await user.click(within(sheet).getByRole('button', { name: 'Merge' }))

    await screen.findByRole('list', { name: 'Routines' })
    expect(await screen.findByText('Backup merged')).toBeDefined()
    await waitFor(() => expect(hologram()).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(openBackup()))
  })
})

describe('empty History and Progress', () => {
  it.each([
    ['/history', 'Your sessions will show up here.'],
    ['/progress', 'Your progress will show up here.'],
  ])('shows a hint without a button on %s', async (path, hint) => {
    renderApp(path)

    const main = within(screen.getByRole('main'))
    expect(await screen.findByText(hint)).toBeDefined()
    expect(main.queryByRole('button')).toBeNull()
    expect(main.queryByRole('link')).toBeNull()
  })
})
