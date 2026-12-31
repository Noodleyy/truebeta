import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { addStep, createExercise } from '../../data/exercises.ts'
import { createRoutine } from '../../data/routines.ts'
import { renderApp } from '../../test/renderApp.tsx'

const click = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole('button', { name }))
const number = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Reps' }).value
const lastTimeLine = () => screen.queryByText(/^Last time/)?.textContent

/** "Pull day" with a Front lever row, planned on its first step. */
async function frontLeverRow() {
  const { id } = await createExercise({ name: 'Front lever row', measureType: 'reps' })
  await addStep(id, 'Tuck')
  await addStep(id, 'Straddle')
  await createRoutine({
    name: 'Pull day',
    icon: 'power',
    colour: 2,
    prescriptions: [
      { id: 'p', exerciseId: id, sets: { min: 2, max: 2 }, amount: { min: 8, max: 12 } },
    ],
  })
}

async function pickStep(user: UserEvent, from: string, to: string) {
  await click(user, `Progression step, ${from}`)
  const sheet = screen.getByRole('dialog', { name: 'Progression step' })
  await user.click(within(sheet).getByRole('button', { name: to }))
  await screen.findByRole('button', { name: `Progression step, ${to}` })
}

/** Logs 9 reps on Straddle with 5 kg, and starts the Routine again the next day. */
async function theNextDay() {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 2, 5, 12))
  await frontLeverRow()
  const { user } = renderApp('/')
  await click(user, 'Start Pull day')
  await pickStep(user, 'Tuck', 'Straddle')
  await click(user, 'Added weight, none')
  await user.type(await screen.findByRole('textbox', { name: 'Added weight' }), '5')
  await click(user, 'Done')
  await screen.findByRole('button', { name: 'Added weight, 5 kg' })
  await click(user, 'Increase reps')
  await click(user, 'Log set')
  await click(user, 'All exercises')
  await user.click(await screen.findByRole('link', { name: 'Finish' }))
  await user.click(await screen.findByRole('link', { name: 'Done' }))
  vi.setSystemTime(new Date(2026, 2, 6, 12))
  await click(user, 'Start Pull day')
  await screen.findByRole('button', { name: 'Progression step, Straddle' })
  return user
}

describe('“Last time” on the log screen', () => {
  it('names the step and weight only when they were other ones', async () => {
    const user = await theNextDay()
    expect(lastTimeLine()).toBe('Last time: 9 reps')
    expect(number()).toBe('9')

    await pickStep(user, 'Straddle', 'Tuck')

    expect(await screen.findByText('Last time: 9 reps · Straddle')).toBeDefined()
    expect(number()).toBe('8')

    await pickStep(user, 'Tuck', 'Straddle')
    await click(user, 'Added weight, 5 kg')
    await user.clear(await screen.findByRole('textbox', { name: 'Added weight' }))
    await click(user, 'Done')

    expect(await screen.findByText('Last time: 9 reps · 5 kg')).toBeDefined()
    expect(number()).toBe('8')
  })
})
