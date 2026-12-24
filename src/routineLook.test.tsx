import { cleanup, screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderApp } from './test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from './test/routineSteps.ts'

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })

async function makeRoutine(user: UserEvent, name: string) {
  await startRoutine(user, name)
  await saveRoutine(user)
  await screen.findByRole('link', { name })
}

async function openLook(user: UserEvent) {
  await user.click(screen.getByRole('button', { name: 'Icon and colour' }))
  return within(screen.getByRole('dialog', { name: 'Icon and colour' }))
}

/** The name of the chosen radio button in one group of the open sheet. */
function chosen(sheet: Awaited<ReturnType<typeof openLook>>, group: 'Icon' | 'Colour') {
  const radios = within(sheet.getByRole('group', { name: group })).getAllByRole('radio')
  return radios.find((radio) => (radio as HTMLInputElement).checked)?.closest('label')?.textContent
}

/** The Routine colour number that an element is shown in, or `undefined` for the accent. */
const colourOf = (element: HTMLElement) =>
  element.closest<HTMLElement>('[data-routine-colour]')?.dataset['routineColour']

async function colourOfSaved(name: string) {
  return colourOf(await screen.findByRole('button', { name: `Start ${name}` }))
}

describe('the Routine colour', () => {
  it('is the least used one for a new Routine, the lowest number on a tie', async () => {
    const { user } = renderApp('/')

    for (const name of ['A', 'B', 'C', 'D', 'E', 'F', 'G']) await makeRoutine(user, name)

    expect(await colourOfSaved('A')).toBe('1')
    expect(await colourOfSaved('B')).toBe('2')
    expect(await colourOfSaved('F')).toBe('6')
    expect(await colourOfSaved('G')).toBe('1')
  })

  it('does not count Archived Routines as using one', async () => {
    const { user } = renderApp('/')
    await startRoutine(user, 'Pull')
    await addNewExercise(user, 'Pull-up', 'Reps')
    await saveRoutine(user)
    // A started Routine can only be archived, not deleted.
    await user.click(await screen.findByRole('button', { name: 'Start Pull' }))
    await user.click(await screen.findByRole('button', { name: 'Log set' }))
    await user.click(screen.getByRole('link', { name: 'Home' }))
    await user.click(await screen.findByRole('link', { name: 'Pull' }))
    await user.click(await screen.findByRole('button', { name: 'Archive routine' }))
    await heading('Home')

    await makeRoutine(user, 'Core')

    expect(await colourOfSaved('Core')).toBe('1')
  })

  it('can be changed, and others keep theirs', async () => {
    const { user } = renderApp('/')
    await makeRoutine(user, 'Pull')
    await makeRoutine(user, 'Core')

    await user.click(screen.getByRole('link', { name: 'Pull' }))
    await heading('Edit routine')
    const sheet = await openLook(user)
    expect(chosen(sheet, 'Colour')).toBe('Orange')
    await user.click(sheet.getByRole('radio', { name: 'Blue' }))
    expect(chosen(sheet, 'Colour')).toBe('Blue')
    await user.click(sheet.getByRole('button', { name: 'Close' }))
    await saveRoutine(user)

    expect(await colourOfSaved('Pull')).toBe('5')
    expect(await colourOfSaved('Core')).toBe('2')
    // Colour 1 is free again.
    await makeRoutine(user, 'Legs')
    expect(await colourOfSaved('Legs')).toBe('1')
  })
})

describe('the Routine icon', () => {
  it('is chosen from six, and kept', async () => {
    const { user } = renderApp('/')
    await startRoutine(user, 'Pull')
    const sheet = await openLook(user)
    const icons = within(sheet.getByRole('group', { name: 'Icon' })).getAllByRole('radio')
    expect(icons).toHaveLength(6)
    await user.click(sheet.getByRole('radio', { name: 'Climbing' }))
    await user.click(sheet.getByRole('button', { name: 'Close' }))
    await saveRoutine(user)
    await screen.findByRole('link', { name: 'Pull' })

    cleanup()
    const reloaded = renderApp('/')
    await reloaded.user.click(await screen.findByRole('link', { name: 'Pull' }))
    await heading('Edit routine')

    expect(chosen(await openLook(reloaded.user), 'Icon')).toBe('Climbing')
  })
})

describe('the Routine colour through the app', () => {
  it('follows the Routine to logging, the summary and History', async () => {
    const { user } = renderApp('/')
    await makeRoutine(user, 'First')
    await startRoutine(user, 'Pull')
    await addNewExercise(user, 'Pull-up', 'Reps')
    expect(colourOf(screen.getByRole('button', { name: 'Save routine' }))).toBe('2')
    await saveRoutine(user)

    await user.click(await screen.findByRole('button', { name: 'Start Pull' }))
    await heading('Pull-up')
    const log = await screen.findByRole('button', { name: 'Log set' })
    expect(colourOf(log)).toBe('2')
    for (const set of [1, 2, 3]) {
      await user.click(screen.getByRole('button', { name: 'Log set' }))
      // The last one goes on to the summary. Before that, each is waited for.
      if (set < 3) await screen.findByRole('button', { name: `Set ${set}, 5 reps` })
    }

    await heading('Pull')
    expect(colourOf(screen.getByRole('link', { name: 'Done' }))).toBe('2')
    await user.click(screen.getByRole('link', { name: 'Done' }))
    await heading('Home')
    expect(colourOf(screen.getByRole('link', { name: 'Continue' }))).toBe('2')

    await user.click(screen.getByRole('link', { name: 'History' }))
    const row = await screen.findByRole('link', { name: /Pull/ })
    expect(row.querySelector('[data-routine-colour="2"]')).not.toBeNull()
  })

  it('is the accent for a Session without a Routine', async () => {
    const { user } = renderApp('/')

    await user.click(await screen.findByRole('button', { name: 'Start empty session' }))
    const add = await screen.findByRole('button', { name: 'Add exercise' })

    expect(colourOf(add)).toBeUndefined()
  })
})

describe('the order of Prescriptions', () => {
  const rows = () =>
    within(screen.getByRole('grid', { name: 'Exercises' }))
      .getAllByRole('row')
      .map((row) => row.getAttribute('aria-label'))

  it('is changed with the drag handle by keyboard, and saved', async () => {
    const { user } = renderApp('/')
    await startRoutine(user, 'Pull')
    await addNewExercise(user, 'Row', 'Reps')
    await addNewExercise(user, 'Curl', 'Reps')
    await addNewExercise(user, 'Hang', 'Seconds')
    await saveRoutine(user)
    await user.click(await screen.findByRole('link', { name: 'Pull' }))
    await screen.findByRole('grid', { name: 'Exercises' })

    screen.getByRole('button', { name: 'Drag Hang' }).focus()
    await user.keyboard('{Enter}')
    // To before the first one.
    await user.keyboard('{Home}{Enter}')
    await vi.waitFor(() => expect(rows()).toEqual(['Hang', 'Row', 'Curl']))
    await saveRoutine(user)

    await user.click(await screen.findByRole('link', { name: 'Pull' }))
    await screen.findByRole('grid', { name: 'Exercises' })
    expect(rows()).toEqual(['Hang', 'Row', 'Curl'])
  })
})
