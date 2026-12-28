import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'

const click = (user: UserEvent, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }))
const sheet = () => within(screen.getByRole('dialog', { name: 'Plank' }))
const panel = () => within(screen.getByRole('region', { name: 'Editing' }))
const usesAddedWeight = (within = sheet) =>
  within().getByRole<HTMLInputElement>('switch', { name: 'Uses added weight' })
const weight = (end: 'from' | 'to', within = sheet) =>
  within().queryByRole<HTMLInputElement>('textbox', { name: `Added weight ${end}` })

/** The switch is stored at once, and shows what is stored. */
async function turn(user: UserEvent, on: boolean, within = sheet) {
  await user.click(usesAddedWeight(within))
  await vi.waitFor(() => expect(usesAddedWeight(within).checked).toBe(on))
}

/** A new Routine "Core" with Plank, its Prescription sheet open. */
async function openPrescription(user: UserEvent) {
  await startRoutine(user, 'Core')
  await addNewExercise(user, 'Plank', 'Reps')
  await click(user, /^Plank/)
}

/** Saves the Routine, and opens the Prescription again from what was stored. */
async function reopen(user: UserEvent) {
  await saveRoutine(user)
  await user.click(await screen.findByRole('link', { name: 'Core' }))
  await user.click(await screen.findByRole('button', { name: /^Plank/ }))
}

describe('the switch for Added weight', () => {
  it('is on for a new Exercise', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)

    expect(usesAddedWeight().checked).toBe(true)
    expect(weight('from')).not.toBeNull()
  })

  it('takes the field away when off, and brings the plan back when on again', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await user.type(weight('from')!, '7.5')
    await click(user, 'Done')
    await click(user, /^Plank/)

    await turn(user, false)
    expect(weight('from')).toBeNull()
    expect(weight('to')).toBeNull()
    await click(user, 'Done')
    await reopen(user)
    expect(usesAddedWeight().checked).toBe(false)
    expect(weight('from')).toBeNull()
    await turn(user, true)

    expect(weight('from')!.value).toBe('7.5')
  })

  it('is stored at once, not with the Routine, and holds in every Routine', async () => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await click(user, 'Done')
    await reopen(user)

    await turn(user, false)
    await click(user, 'Close')
    await user.click(screen.getByRole('link', { name: 'Back' }))
    await user.click(await screen.findByRole('link', { name: 'New routine' }))
    await user.type(await screen.findByRole('textbox', { name: 'Name' }), 'Other')
    await click(user, 'Add exercise')
    await click(user, /^Plank/)
    await click(user, /^Plank/)

    expect(usesAddedWeight().checked).toBe(false)
    expect(weight('from')).toBeNull()
  })

  it.each([
    ['not a number', 'abc', ''],
    ['a range that ends below its start', '10', '5'],
  ])('does not let hidden %s block storing', async (_, from, to) => {
    const { user } = renderApp('/')
    await openPrescription(user)
    await user.type(weight('from')!, '7.5')
    await click(user, 'Done')
    await click(user, /^Plank/)
    await user.clear(weight('from')!)
    await user.type(weight('from')!, from)
    if (to) await user.type(weight('to')!, to)
    expect(sheet().getByRole('alert')).toBeDefined()

    await turn(user, false)
    await vi.waitFor(() => expect(sheet().queryByRole('alert')).toBeNull())
    // Nor does it come back in the sheet that stayed open.
    await turn(user, true)
    await vi.waitFor(() => expect(weight('from')!.value).toBe('7.5'))
    expect(sheet().queryByRole('alert')).toBeNull()
    await turn(user, false)
    await click(user, 'Done')
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    // What could not be stored counts as not typed: the plan is as it was.
    await click(user, /^Plank/)
    await turn(user, true)
    expect(weight('from')!.value).toBe('7.5')
    expect(weight('to')!.value).toBe('7.5')
  })

  it('works the same in the panel on desktop', async () => {
    const { user } = renderApp('/', { desktop: true })
    await startRoutine(user, 'Core')
    await addNewExercise(user, 'Plank', 'Reps')
    await user.type(weight('from', panel)!, '7.5')
    await user.clear(weight('to', panel)!)
    await user.type(weight('to', panel)!, '5')

    await turn(user, false, panel)
    expect(weight('from', panel)).toBeNull()
    // Nothing keeps the panel on this Prescription, and the Routine can be saved.
    await saveRoutine(user)
    await user.click(await screen.findByRole('link', { name: 'Core' }))
    await screen.findByRole('heading', { level: 2, name: 'Plank' })
    await turn(user, true, panel)

    expect(weight('from', panel)!.value).toBe('7.5')
  })
})
