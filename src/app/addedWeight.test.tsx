import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
// Loaded up front: the first import of the chart library is too slow for a waiting test.
import '../features/progress/ProgressChart.tsx'
import { renderApp } from '../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../test/routineSteps.ts'
import { storeUsesAddedWeight } from '../test/storeUsesAddedWeight.ts'

const click = (user: UserEvent, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }))
const follow = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole('link', { name }))
const circle = (name: string) => screen.findByRole('button', { name })
const addedWeightButton = () => screen.queryByRole('button', { name: /^Added weight/ })

/** A Routine "Core" with Plank, planned with 10 kg, not started yet. */
async function planPlank(user: UserEvent) {
  await startRoutine(user, 'Core')
  await addNewExercise(user, 'Plank', 'Reps')
  await click(user, /^Plank/)
  await user.type(screen.getByRole('textbox', { name: 'Added weight from' }), '10')
  await click(user, 'Done')
  await saveRoutine(user)
}

async function start(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: 'Start Core' }))
  await screen.findByRole('heading', { level: 1, name: 'Plank' })
  await screen.findByRole('group', { name: 'Sets' })
}

async function setAddedWeightTo(user: UserEvent, kg: string) {
  await click(user, /^Added weight/)
  const field = screen.getByRole('textbox', { name: 'Added weight' })
  await user.clear(field)
  if (kg) await user.type(field, kg)
  await click(user, 'Done')
}

/** The button goes, and the focus goes on to the check button. */
async function expectButtonGone() {
  await vi.waitFor(() => expect(addedWeightButton()).toBeNull())
  await vi.waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Log set' })),
  )
}

describe('logging an Exercise that does not use Added weight', () => {
  it('shows no button for it, and starts without the planned one', async () => {
    const { user } = renderApp('/')
    await planPlank(user)
    await storeUsesAddedWeight(false)
    await start(user)

    expect(addedWeightButton()).toBeNull()
    expect(screen.getByRole('button', { name: 'RPE, none' })).toBeDefined()
    await click(user, 'Log set')
    await circle('Set 1, 5 reps')
    await follow(user, 'Back')
    await follow(user, 'History')
    await follow(user, /Core/)
    expect((await screen.findByRole('list', { name: 'Logged' })).textContent).toBe('Plank5 reps')
  })

  it('keeps the button of an Added weight that is recorded, until it is taken off', async () => {
    const { user } = renderApp('/')
    await planPlank(user)
    await start(user)
    await circle('Added weight, 10 kg')

    await storeUsesAddedWeight(false)
    await setAddedWeightTo(user, '12.5')
    await circle('Added weight, 12.5 kg')
    await setAddedWeightTo(user, '')

    await expectButtonGone()
  })

  it('keeps logged Added weight in History and Progress, and lets an old Session change it', async () => {
    const { user } = renderApp('/')
    await planPlank(user)
    await start(user)
    await click(user, 'Log set')
    await circle('Set 1, 5 reps')
    await storeUsesAddedWeight(false)
    await follow(user, 'Back')

    await follow(user, 'Progress')
    await follow(user, /^Plank/)
    expect(
      await screen.findByRole('figure', { name: 'Plank, Added weight per Session' }),
    ).toBeDefined()

    await follow(user, 'History')
    await follow(user, /Core/)
    const logged = await screen.findByRole('list', { name: 'Logged' })
    expect(logged.textContent).toBe('Plank5 reps · +10 kg')
    await user.click(within(logged).getByRole('link', { name: /^Plank/ }))
    await circle('Added weight, 10 kg')
    await setAddedWeightTo(user, '')

    await expectButtonGone()
  })

  it('has the button again once the Exercise uses it again', async () => {
    const { user } = renderApp('/')
    await planPlank(user)
    await storeUsesAddedWeight(false)
    await start(user)
    expect(addedWeightButton()).toBeNull()

    await storeUsesAddedWeight(true)

    await circle('Added weight, none')
  })
})
