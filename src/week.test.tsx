import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderApp } from './test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from './test/routineSteps.ts'

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const click = (user: UserEvent, name: string) => user.click(screen.getByRole('button', { name }))
const follow = async (user: UserEvent, name: string) =>
  user.click(await screen.findByRole('link', { name }))

/** March 2026: the 2nd is a Monday. */
function on(day: number, hour = 10) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 2, day, hour))
}

async function makeRoutine(user: UserEvent, name: string) {
  await startRoutine(user, name)
  await addNewExercise(user, `${name} exercise`, 'Reps')
  await saveRoutine(user)
  await screen.findByRole('link', { name })
}

/** Logs one Set of the Session on screen, and goes Home. */
async function logOne(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: 'Log set' }))
  await screen.findByRole('button', { name: 'Set 1, 5 reps' })
  await follow(user, 'Back')
  await heading('Home')
}

async function train(user: UserEvent, routine: string) {
  await user.click(await screen.findByRole('button', { name: `Start ${routine}` }))
  await heading(`${routine} exercise`)
  await logOne(user)
}

async function trainWithoutRoutine(user: UserEvent) {
  await click(user, 'Start empty session')
  await user.click(await screen.findByRole('button', { name: 'Add exercise' }))
  const sheet = within(await screen.findByRole('dialog', { name: 'Add exercise' }))
  await user.type(sheet.getByRole('textbox', { name: 'New exercise' }), 'Hang')
  await user.click(sheet.getByRole('button', { name: 'Create exercise' }))
  await heading('Hang')
  // Its only Set: on to the summary.
  await click(user, 'Log set')
  await follow(user, 'Done')
  await heading('Home')
}

const days = async () =>
  within(await screen.findByRole('list', { name: 'This week' })).getAllByRole('listitem')

/** What a screen reader says: without what is hidden from it. */
function spoken(element: HTMLElement) {
  const copy = element.cloneNode(true) as HTMLElement
  for (const hidden of copy.querySelectorAll('[aria-hidden]')) hidden.remove()
  return copy.textContent.replace(/^(\w+),/, '$1')
}

// Long ways through the app: several Sessions, each logged by hand.
describe('the week on Home', { timeout: 15_000 }, () => {
  it('shows seven days, Monday first, and which had a Session', async () => {
    on(1)
    const { user } = renderApp('/')
    await makeRoutine(user, 'Pull')
    // Sunday of the week before: not in this week.
    await train(user, 'Pull')
    on(3)
    await train(user, 'Pull')
    on(5)
    await trainWithoutRoutine(user)

    expect((await days()).map(spoken)).toEqual([
      'Monday 2 March, not trained',
      'Tuesday 3 March, trained, Pull',
      'Wednesday 4 March, not trained',
      'Thursday 5 March, trained, Session',
      'Friday 6 March, not trained',
      'Saturday 7 March, not trained',
      'Sunday 8 March, not trained',
    ])
    const all = await days()
    expect(all.map((day) => day.getAttribute('aria-current'))).toEqual([
      ...[null, null, null],
      'date',
      ...[null, null, null],
    ])
  })
  it('gives a trained day the colour of its last Session, or the accent without a Routine', async () => {
    on(2)
    const { user } = renderApp('/')
    await makeRoutine(user, 'Pull')
    await makeRoutine(user, 'Core')
    await train(user, 'Core')
    on(2, 12)
    await train(user, 'Pull')
    on(3)
    await train(user, 'Core')
    on(4)
    await train(user, 'Pull')
    on(4, 12)
    await trainWithoutRoutine(user)

    // Each mark's colour number, `undefined` for the accent.
    const colours = (await days()).map(
      (day) => day.querySelector<HTMLElement>('.routine-shape')?.dataset['routineColour'],
    )
    expect(colours.slice(0, 3)).toEqual(['1', '2', undefined])
    expect((await days())[2]!.querySelector('.routine-shape')).not.toBeNull()
  })
})

describe('the date a Routine was last done', () => {
  it('is the latest start of its Sessions, and left out before the first', async () => {
    on(3)
    const { user } = renderApp('/')
    await makeRoutine(user, 'Pull')
    await makeRoutine(user, 'Core')
    await train(user, 'Pull')
    on(5)
    await train(user, 'Pull')

    expect(await screen.findByRole('link', { name: /^Pull/ })).toHaveProperty(
      'textContent',
      'Pull Thu, 5 Mar 2026, last done',
    )
    expect(screen.getByRole('link', { name: 'Core' })).toBeDefined()
  })
})
