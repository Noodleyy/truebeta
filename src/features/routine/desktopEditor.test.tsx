import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'

const panel = () => screen.getByRole('region', { name: 'Editing' })
const inPanel = () => within(panel())
const row = (name: string) =>
  within(screen.getByRole('list', { name: 'Exercises' })).getByRole('button', {
    name: new RegExp(`^${name}`),
  })
const marked = () =>
  within(screen.getByRole('list', { name: 'Exercises' }))
    .getAllByRole('button')
    .filter((each) => each.getAttribute('aria-current') === 'true')
    .map((each) => each.textContent)
const heading = (name: string) => screen.findByRole('heading', { level: 2, name })
const focused = () => document.activeElement
const button = (name: string) => screen.getByRole('button', { name })

/** A new Routine "Core" on desktop, with these Exercises; the last one added is open. */
async function draft(...names: string[]) {
  const app = renderApp('/', { desktop: true })
  await startRoutine(app.user, 'Core')
  for (const name of names) {
    await app.user.click(button('Add exercise'))
    await addInPanel(app.user, name)
  }
  return app
}

async function addInPanel(user: UserEvent, name: string) {
  await user.type(inPanel().getByRole('textbox', { name: 'New exercise' }), name)
  await user.click(inPanel().getByRole('button', { name: 'Create exercise' }))
  await heading(name)
}

/** The same Routine saved and opened again, so that nothing was chosen yet. */
async function reopened(...names: string[]) {
  const app = await draft(...names)
  await saveRoutine(app.user)
  await app.user.click(await screen.findByRole('link', { name: 'Core' }))
  await heading(names[0]!)
  return app
}

describe('the panel beside the draft', () => {
  it('offers the Exercises to choose from while there are none, without a way out', async () => {
    await draft()

    expect(inPanel().getByRole('heading', { level: 2, name: 'Add exercise' })).toBeDefined()
    expect(inPanel().queryByRole('button', { name: 'Close' })).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens the Prescription of an added Exercise, with its row marked and the focus', async () => {
    const { user } = await draft()
    await addNewExercise(user, 'Plank', 'Reps')

    expect(await heading('Plank')).toBeDefined()
    expect(focused()).toBe(panel())
    expect(marked()).toEqual([row('Plank').textContent])
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens the first Exercise of a Routine, with the Progression ladder below', async () => {
    await reopened('Plank', 'Curl')

    expect(marked()).toEqual([row('Plank').textContent])
    expect(inPanel().getByRole('heading', { level: 2, name: 'Progression steps' })).toBeDefined()
    expect(inPanel().queryByRole('button', { name: 'Progression steps' })).toBeNull()
    expect(inPanel().queryByRole('button', { name: 'Close' })).toBeNull()
  })

  it('puts a change in the draft at once, without "Done", and "Save routine" stores it', async () => {
    const { user } = await draft('Plank')

    await user.click(button('Increase sets to'))
    await user.type(inPanel().getByRole('textbox', { name: 'Tempo' }), '3010')

    expect(row('Plank').textContent).toContain('3–4 × 5')
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull()

    await saveRoutine(user)
    await user.click(await screen.findByRole('link', { name: 'Core' }))
    await heading('Plank')
    expect(row('Plank').textContent).toContain('3–4 × 5')
    expect(inPanel().getByRole<HTMLInputElement>('textbox', { name: 'Tempo' }).value).toBe('3010')
  })

  it('stores a typed Exercise name when the field is left, and a new ladder step at once', async () => {
    const { user } = await draft('Plank')

    const field = inPanel().getByRole('textbox', { name: 'Exercise name' })
    await user.clear(field)
    await user.type(field, 'Side plank')
    await user.tab()
    await heading('Side plank')
    await user.type(inPanel().getByRole('textbox', { name: 'New step' }), 'Knees{Enter}')
    await inPanel().findByRole('listitem', { name: 'Knees' })

    // Left without saving the Routine: both are stored all the same.
    await user.click(screen.getByRole('link', { name: 'Home' }))
    await user.click(await screen.findByRole('link', { name: 'New routine' }))
    await user.click(await screen.findByRole('button', { name: 'Side plank' }))
    expect(await inPanel().findByRole('listitem', { name: 'Knees' })).toBeDefined()
  })

  it('leaves an unsaved Routine through the sidebar without a warning', async () => {
    const { user } = await draft('Plank')

    await user.click(screen.getByRole('link', { name: 'Home' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Home' })).toBeDefined()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('link', { name: 'Core' })).toBeNull()
  })

  it('shows the words of the main buttons and of putting away', async () => {
    await reopened('Plank')

    expect(button('Add exercise').textContent).toBe('Add exercise')
    expect(button('Save routine').textContent).toBe('Save routine')
    expect((await screen.findByRole('button', { name: 'Delete routine' })).textContent).toBe(
      'Delete routine',
    )
  })

  it('shows the next Prescription after removing one, with the focus on the add button', async () => {
    const { user } = await draft('Plank', 'Curl')

    await user.click(button('Remove from routine'))

    expect(await heading('Plank')).toBeDefined()
    await waitFor(() => expect(focused()).toBe(button('Add exercise')))
  })
})

describe('what cannot be stored', () => {
  it('holds the Prescription open until it is put right', async () => {
    const { user } = await draft('Plank', 'Curl')
    await user.click(button('Increase sets from'))
    const problem = () => inPanel().getByRole('alert').textContent

    for (const away of [row('Plank'), button('Add exercise'), button('Icon and colour')]) {
      await user.click(away)
      expect(inPanel().getByRole('heading', { level: 2, name: 'Curl' })).toBeDefined()
      expect(problem()).toMatch(/sets range/)
      expect(focused()).toBe(panel())
    }
    await saveRoutine(user)
    expect(screen.getByRole('heading', { level: 1, name: 'New routine' })).toBeDefined()

    await user.click(button('Increase sets to'))
    await user.click(row('Plank'))
    expect(await heading('Plank')).toBeDefined()
    expect(row('Curl').textContent).toContain('4 × 5')
  })

  it('also holds it for a blank name', async () => {
    const { user } = await draft('Plank', 'Curl')
    await user.clear(inPanel().getByRole('textbox', { name: 'Exercise name' }))

    await user.click(row('Plank'))

    expect(inPanel().getByRole('alert').textContent).toMatch(/name/)
    expect(marked()).toEqual([row('Curl').textContent])
  })

  it('can be removed all the same', async () => {
    const { user } = await draft('Plank', 'Curl')
    await user.click(button('Increase sets from'))

    await user.click(button('Remove from routine'))
    await user.click(row('Plank'))

    expect(focused()).toBe(panel())
    expect(await heading('Plank')).toBeDefined()
  })
})

describe('focus', () => {
  it('moves to the panel with a row, and Escape brings it back', async () => {
    const { user } = await draft('Plank', 'Curl')

    row('Plank').focus()
    await user.keyboard('{Enter}')
    expect(focused()).toBe(panel())
    await user.keyboard('{Escape}')

    expect(focused()).toBe(row('Plank'))
    expect(inPanel().getByRole('heading', { level: 2, name: 'Plank' })).toBeDefined()
  })

  it('goes back from the icon and colour, and from the choice of an Exercise', async () => {
    const { user } = await draft('Plank')

    await user.click(button('Icon and colour'))
    expect(focused()).toBe(panel())
    expect(inPanel().getByRole('heading', { level: 2, name: 'Icon and colour' })).toBeDefined()
    expect(marked()).toEqual([])
    await user.keyboard('{Escape}')
    expect(await heading('Plank')).toBeDefined()
    await waitFor(() => expect(focused()).toBe(button('Icon and colour')))

    await user.click(button('Add exercise'))
    await user.click(inPanel().getByRole('button', { name: 'Close' }))
    expect(await heading('Plank')).toBeDefined()
    await waitFor(() => expect(focused()).toBe(button('Add exercise')))
  })
})

describe('crossing 1024 px with the editor', () => {
  it('keeps a Prescription that was opened, and what is typed in it, both ways', async () => {
    const { user, resize } = await draft('Plank')
    await user.type(inPanel().getByRole('textbox', { name: 'Tempo' }), '30')
    await user.type(inPanel().getByRole('textbox', { name: 'New step' }), 'Kne')

    resize(false)
    const sheet = screen.getByRole('dialog', { name: 'Plank' })
    expect(within(sheet).getByRole<HTMLInputElement>('textbox', { name: 'Tempo' }).value).toBe('30')
    const ladder = screen.getByRole('dialog', { name: 'Progression steps' })
    expect(within(ladder).getByRole<HTMLInputElement>('textbox', { name: 'New step' }).value).toBe(
      'Kne',
    )

    resize(true)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(inPanel().getByRole<HTMLInputElement>('textbox', { name: 'Tempo' }).value).toBe('30')
    expect(inPanel().getByRole<HTMLInputElement>('textbox', { name: 'New step' }).value).toBe('Kne')
  })

  it('takes a Prescription opened on a phone into the panel, and its changes into the draft', async () => {
    const { user, resize } = await draft('Plank')
    await user.click(screen.getByRole('link', { name: 'Home' }))
    resize(false)
    await startRoutine(user, 'Legs')
    await addNewExercise(user, 'Squat', 'Reps')
    await user.click(row('Squat'))
    await user.click(button('Increase sets to'))

    resize(true)

    expect(await heading('Squat')).toBeDefined()
    expect(row('Squat').textContent).toContain('3–4 × 5')
  })

  it('keeps a Prescription that was only tapped, as Safari focuses no tapped button', async () => {
    const { resize } = await reopened('Plank')
    const more = button('Increase sets from')
    fireEvent.pointerDown(more)
    fireEvent.click(more)

    resize(false)

    expect(screen.getByRole('dialog', { name: 'Plank' })).toBeDefined()
  })

  it('opens no sheet for what was only shown by default', async () => {
    const { resize } = await reopened('Plank')

    resize(false)

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('region', { name: 'Editing' })).toBeNull()
  })
})
