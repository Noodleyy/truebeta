import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'

const desktop = () => renderApp('/', { desktop: true })
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const click = (user: UserEvent, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }))
const aside = () => within(screen.getByRole('region', { name: 'Exercises' }))
const rows = () =>
  within(aside().getByRole('list', { name: 'In this session' }))
    .getAllByRole('listitem')
    .map((row) => row.textContent)
const logButton = () => screen.getByRole('button', { name: 'Log set' })
const focusOn = (element: () => Element) =>
  waitFor(() => expect(document.activeElement).toBe(element()))
const sets = () =>
  within(screen.getByRole('group', { name: 'Sets' }))
    .getAllByRole('button', { name: /^Set \d/ })
    .map((set) => set.getAttribute('aria-label'))
const selected = () =>
  within(screen.getByRole('group', { name: 'Sets' }))
    .getAllByRole('button')
    .find((set) => set.getAttribute('aria-current') === 'true')
    ?.getAttribute('aria-label')
const field = (name = 'Reps') => screen.getByRole<HTMLInputElement>('textbox', { name })
const holds = (value: string) => waitFor(() => expect(field().value).toBe(value))
const logged = (name: string) => screen.findByRole('button', { name })
/** Drops the focus, as after a click on the page itself. */
const blur = () => (document.activeElement as HTMLElement).blur()

/** Makes a Routine of these Exercises, each 3 × 5 reps, and starts it. */
async function start(user: UserEvent, ...exercises: string[]) {
  await startRoutine(user, 'Pull day')
  for (const name of exercises) await addNewExercise(user, name, 'Reps')
  await saveRoutine(user)
  await user.click(await screen.findByRole('button', { name: 'Start Pull day' }))
  await heading(exercises[0]!)
}

async function createInDialog(user: UserEvent, title: string, name: string) {
  const dialog = within(await screen.findByRole('dialog', { name: title }))
  await user.type(dialog.getByRole('textbox', { name: 'New exercise' }), name)
  await user.click(dialog.getByRole('button', { name: 'Create exercise' }))
}

describe('the Exercises beside the logging', () => {
  it('lists them with their logged count and marks the current one', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up', 'Row')
    await click(user, 'Log set')
    await logged('Set 1, 5 reps')

    await waitFor(() => expect(rows()).toEqual(['Pull-up1 / 3 sets', 'Row0 / 3 sets']))
    expect(
      aside()
        .getByRole('button', { name: /^Pull-up/ })
        .getAttribute('aria-current'),
    ).toBe('true')
    expect(screen.queryByRole('button', { name: 'All exercises' })).toBeNull()
    expect(aside().getByRole('button', { name: 'Add exercise' }).textContent).toBe('Add exercise')
    expect(aside().getByRole('link', { name: 'Finish' }).textContent).toBe('Finish')
  })

  it('jumps to an Exercise with a click and moves the focus to the check button', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up', 'Row')

    await user.click(aside().getByRole('button', { name: /^Row/ }))

    await heading('Row')
    await focusOn(logButton)
  })

  it('adds an Exercise from a dialog, and opens it', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up')

    await user.click(aside().getByRole('button', { name: 'Add exercise' }))
    await createInDialog(user, 'Add exercise', 'Curl')

    await heading('Curl')
    await focusOn(logButton)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('swaps an Exercise from a dialog', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up', 'Row')

    await user.click(aside().getByRole('button', { name: 'Swap Pull-up' }))
    await createInDialog(user, 'Swap Pull-up', 'Curl')

    await heading('Curl')
    await focusOn(logButton)
    await waitFor(() => expect(rows()).toEqual(['Curl0 / 1 sets', 'Row0 / 3 sets']))
  })

  it('removes an Exercise that holds something, with an Undo message', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up', 'Row')
    await click(user, 'Log set')
    await logged('Set 1, 5 reps')

    await user.click(aside().getByRole('button', { name: 'Remove Pull-up' }))

    await heading('Row')
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Pull-up removed'))
    await focusOn(() => screen.getByRole('button', { name: 'Undo' }))
    await click(user, 'Undo')
    await heading('Pull-up')
  })

  it('leaves the focus at the check button after removing an empty one', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up', 'Row')

    await user.click(aside().getByRole('button', { name: 'Remove Row' }))

    await waitFor(() => expect(rows()).toEqual(['Pull-up0 / 3 sets']))
    await focusOn(logButton)
  })

  it('focuses Undo after removing the only Exercise', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up')
    await click(user, 'Log set')
    await logged('Set 1, 5 reps')

    await user.click(aside().getByRole('button', { name: 'Remove Pull-up' }))

    await focusOn(() => screen.getByRole('button', { name: 'Undo' }))
  })

  it('gives the check button the focus when the list opened on a narrow window closes', async () => {
    const { user, resize } = desktop()
    await start(user, 'Pull-up')
    resize(false)
    await click(user, 'All exercises')
    resize(true)

    const sheet = screen.getByRole('dialog', { name: 'Exercises' })
    await user.click(within(sheet).getByRole('button', { name: 'Close' }))

    await focusOn(logButton)
  })

  it('is not there on a phone, and crossing 1024 px keeps what was typed', async () => {
    const { user, resize } = desktop()
    await start(user, 'Pull-up')
    await user.clear(field())
    await user.type(field(), '12')

    resize(false)
    expect(screen.queryByRole('region', { name: 'Exercises' })).toBeNull()
    expect(screen.getByRole('button', { name: 'All exercises' })).toBeDefined()
    expect(field().value).toBe('12')

    resize(true)
    expect(field().value).toBe('12')
    expect(aside().getByRole('list', { name: 'In this session' })).toBeDefined()
  })

  it('keeps an open dialog across 1024 px', async () => {
    const { user, resize } = desktop()
    await start(user, 'Pull-up')
    await user.click(aside().getByRole('button', { name: 'Add exercise' }))
    const name = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'New exercise' })
    await user.type(name(), 'Cur')

    resize(false)
    expect(name().value).toBe('Cur')
  })
})

describe('the keyboard while logging', () => {
  it('changes the number with Up and Down, never below 1, also held down', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up')
    blur()

    await user.keyboard('{ArrowUp}')
    await holds('6')
    await user.keyboard('{ArrowUp>3/}')
    await holds('9')
    await user.keyboard('{ArrowDown>12/}')
    await holds('1')
  })

  it('goes to the previous and next Set with Left and Right', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up')
    blur()

    await user.keyboard('{ArrowRight}')
    expect(selected()).toBe('Set 2, empty')
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(selected()).toBe('Set 3, empty')
    await user.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}')
    expect(selected()).toBe('Set 1, empty')
  })

  it('takes the focus along from a Set', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up')
    screen.getByRole('button', { name: 'Set 1, empty' }).focus()

    await user.keyboard('{ArrowRight}')

    await focusOn(() => screen.getByRole('button', { name: 'Set 2, empty' }))
  })

  it('logs with Enter, once when held down', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up')
    blur()

    await user.keyboard('{Enter>4/}')

    await logged('Set 1, 5 reps')
    await waitFor(() => expect(selected()).toBe('Set 2, empty'))
    expect(sets()).toEqual(['Set 1, 5 reps', 'Set 2, empty', 'Set 3, empty'])
  })

  it('works on the number field, where Left and Right move the text cursor', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up')
    await user.click(field())

    await user.keyboard('{ArrowUp}')
    await holds('6')
    await user.keyboard('{ArrowLeft}{ArrowRight}{ArrowRight}')
    expect(selected()).toBe('Set 1, empty')
    await user.keyboard('{Enter}')
    await logged('Set 1, 6 reps')
  })

  it('logs with Enter on the selected Set, and selects another one', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up')
    screen.getByRole('button', { name: 'Set 2, empty' }).focus()

    await user.keyboard('{Enter}')
    expect(selected()).toBe('Set 2, empty')
    await user.keyboard('{Enter}')

    await logged('Set 2, 5 reps')
  })

  it('logs with Enter on the check button', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up')
    logButton().focus()

    await user.keyboard('{Enter}')

    await logged('Set 1, 5 reps')
  })

  it('leaves a key to any other button', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up')
    await click(user, 'Increase reps')

    await user.keyboard('{Enter}')
    await holds('7')
    await user.keyboard('{ArrowUp}{ArrowRight}')

    await holds('7')
    expect(selected()).toBe('Set 1, empty')
    expect(sets()).toEqual(['Set 1, empty', 'Set 2, empty', 'Set 3, empty'])
  })

  it('does nothing with Ctrl, Alt or Cmd', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up')
    blur()

    await user.keyboard(
      '{Control>}{ArrowUp}{Enter}{/Control}{Alt>}{ArrowRight}{/Alt}{Meta>}{ArrowUp}{/Meta}',
    )

    await holds('5')
    expect(selected()).toBe('Set 1, empty')
  })

  it('is off while a dialog is open', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up')
    await click(user, 'RPE, none')
    blur()

    await user.keyboard('{ArrowUp}{ArrowRight}{Enter}')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }))

    await holds('5')
    expect(sets()).toEqual(['Set 1, empty', 'Set 2, empty', 'Set 3, empty'])
  })

  it('also works in a narrow window', async () => {
    const { user } = renderApp('/')
    await start(user, 'Pull-up')
    blur()

    await user.keyboard('{ArrowUp}{Enter}')

    await logged('Set 1, 6 reps')
  })

  it('is named below Finish', async () => {
    const { user } = desktop()
    await start(user, 'Pull-up')

    expect(aside().getByText('↑↓ number · ←→ set · Enter log')).toBeDefined()
  })
})

describe('the Hold timer', () => {
  it('takes the keys, so that nothing changes behind it', async () => {
    const { user } = desktop()
    await startRoutine(user, 'Core')
    await addNewExercise(user, 'Plank', 'Seconds')
    await saveRoutine(user)
    await user.click(await screen.findByRole('button', { name: 'Start Core' }))
    await heading('Plank')

    await click(user, 'Start hold timer')
    blur()
    await user.keyboard('{ArrowUp}{ArrowRight}')
    await click(user, 'Cancel hold timer')

    await waitFor(() => expect(field('Seconds').value).toBe('10'))
    expect(selected()).toBe('Set 1, empty')
  })
})
