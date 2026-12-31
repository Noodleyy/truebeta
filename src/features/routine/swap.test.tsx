import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'
import { storedData, storeOnPrescriptions } from '../../test/storedData.ts'

const exerciseList = () => screen.getByRole('list', { name: 'Exercises' })
const row = (name: string) =>
  within(exerciseList()).getByRole('button', { name: new RegExp(`^${name}`) })
const names = () =>
  within(exerciseList())
    .getAllByRole('listitem')
    .map((item) => item.textContent)
const focused = () => document.activeElement
const dialog = (name: string) => within(screen.getByRole('dialog', { name }))

/** Swaps the Exercise of the open sheet for a new one. */
async function swapForNew(user: UserEvent, old: string, name: string, measure: 'Reps' | 'Seconds') {
  await user.click(dialog(old).getByRole('button', { name: `Swap ${old}` }))
  const list = dialog(`Swap ${old}`)
  await user.type(list.getByRole('textbox', { name: 'New exercise' }), name)
  await user.click(list.getByRole('radio', { name: measure }))
  await user.click(list.getByRole('button', { name: 'Create exercise' }))
  await screen.findByRole('dialog', { name })
}

/** "Pull day" with three Exercises, saved and opened again, with the sheet of the middle one. */
async function pullDay() {
  const app = renderApp('/')
  await startRoutine(app.user, 'Pull day')
  await addNewExercise(app.user, 'Curl', 'Reps')
  await addNewExercise(app.user, 'Row', 'Reps')
  await addNewExercise(app.user, 'Shrug', 'Reps')
  await app.user.click(row('Row'))
  const sheet = dialog('Row')
  await app.user.click(sheet.getByRole('button', { name: 'Increase sets to' }))
  await app.user.click(sheet.getByRole('button', { name: 'Increase reps to' }))
  await app.user.type(sheet.getByRole('textbox', { name: 'Added weight from' }), '10')
  await app.user.type(sheet.getByRole('textbox', { name: 'Rest from' }), '90')
  await app.user.type(sheet.getByRole('textbox', { name: 'Tempo' }), '3010')
  await app.user.click(sheet.getByRole('button', { name: 'Done' }))
  await saveRoutine(app.user)
  await app.user.click(await screen.findByRole('link', { name: 'Pull day' }))
  await app.user.click(await screen.findByRole('button', { name: /^Row/ }))
  return app
}

const storedPrescription = async (at: number) => {
  const { routines } = await storedData()
  return routines[0]!.prescriptions[at]!
}

describe('Swapping an Exercise of a Routine', () => {
  it('puts the new one at the same place, with the same Sets, reps, rest and tempo', async () => {
    const { user } = await pullDay()
    const before = await storedPrescription(1)
    // A field this version does not know comes along too.
    await storeOnPrescriptions({ later: 'kept' })
    await user.click(dialog('Row').getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('link', { name: 'Back' }))
    await user.click(await screen.findByRole('link', { name: 'Pull day' }))
    await user.click(await screen.findByRole('button', { name: /^Row/ }))

    await swapForNew(user, 'Row', 'Face pull', 'Reps')
    await user.click(dialog('Face pull').getByRole('button', { name: 'Done' }))

    expect(names().map((text) => text.replace(/\d.*/, ''))).toEqual(['Curl', 'Face pull', 'Shrug'])
    expect(row('Face pull').textContent).toContain('3–4 × 5–6')
    await saveRoutine(user)
    await screen.findByRole('link', { name: 'Pull day' })
    const after = await storedPrescription(1)
    expect(after).toEqual({
      id: before.id,
      exerciseId: (await storedData()).exercises.find((each) => each.name === 'Face pull')!.id,
      sets: { min: 3, max: 4 },
      amount: { min: 5, max: 6 },
      rest: { min: 90, max: 90 },
      tempo: '3010',
      later: 'kept',
    })
  })

  it('starts at the default hold time for another Measure type', async () => {
    const { user } = await pullDay()

    await swapForNew(user, 'Row', 'Plank', 'Seconds')
    await user.click(dialog('Plank').getByRole('button', { name: 'Done' }))

    expect(row('Plank').textContent).toContain('3–4 × 10 s')
  })

  it('takes an Exercise from the list, without the one that is there', async () => {
    const { user } = await pullDay()

    await user.click(dialog('Row').getByRole('button', { name: 'Swap Row' }))
    const list = within(dialog('Swap Row').getByRole('list', { name: 'Your exercises' }))
    expect(list.queryByRole('button', { name: 'Row' })).toBeNull()
    await user.click(list.getByRole('button', { name: 'Curl' }))

    expect(await screen.findByRole('dialog', { name: 'Curl' })).toBeDefined()
    await user.click(dialog('Curl').getByRole('button', { name: 'Done' }))
    expect(names().filter((text) => text.startsWith('Curl'))).toHaveLength(2)
  })

  it('brings the focus back to the row of the new Exercise', async () => {
    const { user } = await pullDay()

    await swapForNew(user, 'Row', 'Face pull', 'Reps')
    await user.click(dialog('Face pull').getByRole('button', { name: 'Done' }))

    await waitFor(() => expect(focused()).toBe(row('Face pull')))
  })

  it('goes back to the sheet, as it was filled in, when the list is closed', async () => {
    const { user } = await pullDay()

    await user.click(dialog('Row').getByRole('button', { name: 'Increase sets to' }))
    await user.click(dialog('Row').getByRole('button', { name: 'Swap Row' }))
    await user.click(dialog('Swap Row').getByRole('button', { name: 'Close' }))

    expect(dialog('Row').getByRole('status', { name: 'Sets to' }).textContent).toBe('5')
    await user.click(dialog('Row').getByRole('button', { name: 'Close' }))
    expect(row('Row').textContent).toContain('3–4 ×')
    expect(focused()).toBe(row('Row'))
  })

  it('does not swap while something in the sheet cannot be stored', async () => {
    const { user } = await pullDay()

    await user.click(dialog('Row').getByRole('button', { name: 'Increase sets from' }))
    await user.click(dialog('Row').getByRole('button', { name: 'Increase sets from' }))
    const swap = dialog('Row').getByRole('button', { name: 'Swap Row' })
    await user.click(swap)

    expect(swap.getAttribute('aria-disabled')).toBe('true')
    expect(screen.queryByRole('dialog', { name: 'Swap Row' })).toBeNull()
  })

  it('changes nothing when the Routine is left unsaved, nor any other Routine', async () => {
    const { user } = await pullDay()
    const before = (await storedData()).routines

    await swapForNew(user, 'Row', 'Face pull', 'Reps')
    await user.click(dialog('Face pull').getByRole('button', { name: 'Done' }))
    await user.click(screen.getByRole('link', { name: 'Back' }))

    await screen.findByRole('link', { name: 'Pull day' })
    expect((await storedData()).routines).toEqual(before)
  })

  it('changes only the Routine that is saved', async () => {
    const { user } = await pullDay()
    await user.click(dialog('Row').getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('link', { name: 'Back' }))
    await screen.findByRole('link', { name: 'Pull day' })
    await startRoutine(user, 'Other day')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))
    await user.click(dialog('Add exercise').getByRole('button', { name: 'Row' }))
    await saveRoutine(user)
    await user.click(await screen.findByRole('link', { name: 'Pull day' }))
    await user.click(await screen.findByRole('button', { name: /^Row/ }))

    await swapForNew(user, 'Row', 'Face pull', 'Reps')
    await user.click(dialog('Face pull').getByRole('button', { name: 'Done' }))
    await saveRoutine(user)

    await user.click(await screen.findByRole('link', { name: 'Other day' }))
    expect(await screen.findByRole('button', { name: /^Row/ })).toBeDefined()
  })
})

describe('Swapping in the panel beside the draft', () => {
  const panel = () => screen.getByRole('region', { name: 'Editing' })
  const inPanel = () => within(panel())

  async function draft() {
    const app = renderApp('/', { desktop: true })
    await startRoutine(app.user, 'Core')
    await addNewExercise(app.user, 'Plank', 'Reps')
    return app
  }

  it('opens the list in the panel and then the new Exercise, with the focus', async () => {
    const { user } = await draft()
    await user.click(inPanel().getByRole('button', { name: 'Increase sets to' }))

    inPanel().getByRole('button', { name: 'Swap Plank' }).focus()
    await user.keyboard('{Enter}')
    expect(inPanel().getByRole('heading', { level: 2, name: 'Swap Plank' })).toBeDefined()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(focused()).toBe(panel())
    expect(row('Plank').getAttribute('aria-current')).toBe('true')

    await user.type(inPanel().getByRole('textbox', { name: 'New exercise' }), 'Dead bug')
    await user.click(inPanel().getByRole('button', { name: 'Create exercise' }))

    expect(await inPanel().findByRole('heading', { level: 2, name: 'Dead bug' })).toBeDefined()
    expect(focused()).toBe(panel())
    expect(row('Dead bug').textContent).toContain('3–4 × 5')
    expect(row('Dead bug').getAttribute('aria-current')).toBe('true')
    await user.keyboard('{Escape}')
    expect(focused()).toBe(row('Dead bug'))
  })

  it('goes back to the Prescription from the list, by Close and by Escape', async () => {
    const { user } = await draft()

    for (const leave of [
      () => user.click(inPanel().getByRole('button', { name: 'Close' })),
      () => user.keyboard('{Escape}'),
    ]) {
      await user.click(inPanel().getByRole('button', { name: 'Swap Plank' }))
      await leave()
      expect(inPanel().getByRole('heading', { level: 2, name: 'Plank' })).toBeDefined()
      expect(focused()).toBe(panel())
    }
  })

  it('keeps what was filled in on a phone when the window widens with the list open', async () => {
    const { user, resize } = await draft()
    resize(false)
    await user.click(row('Plank'))
    await user.click(dialog('Plank').getByRole('button', { name: 'Increase sets to' }))
    await user.click(dialog('Plank').getByRole('button', { name: 'Swap Plank' }))

    resize(true)

    expect(inPanel().getByRole('heading', { level: 2, name: 'Swap Plank' })).toBeDefined()
    await waitFor(() => expect(row('Plank').textContent).toContain('3–4 × 5'))
    await user.click(inPanel().getByRole('button', { name: 'Close' }))
    expect(inPanel().getByRole('status', { name: 'Sets to' }).textContent).toBe('4')
  })

  it('keeps a typed Added weight after the list was closed', async () => {
    const { user } = await draft()
    await user.click(inPanel().getByRole('button', { name: 'Swap Plank' }))
    await user.click(inPanel().getByRole('button', { name: 'Close' }))
    const from = () => inPanel().getByRole('textbox', { name: 'Added weight from' })
    await user.type(from(), '10')
    await user.type(from(), 'x')

    // Off and on again: what could not be stored goes, what was stored before stays.
    const uses = () =>
      inPanel().getByRole<HTMLInputElement>('switch', { name: 'Uses added weight' })
    await user.click(uses())
    await waitFor(() => expect(uses().checked).toBe(false))
    await user.click(uses())

    await waitFor(() => expect(from()).toHaveProperty('value', '10'))
  })
})
