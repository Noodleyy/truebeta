// During and right after a Session of a Plan (#158).
import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { goToWeek, startCycle, stopCycle } from '../data/cycles.ts'
import { paths } from '../domain-ui/routes.ts'
import {
  at,
  hypertrophy,
  sessionsOf,
  setClock,
  start,
  train,
  type TestPlan,
} from '../test/cycles.ts'
import { changePlan } from '../test/plans.ts'
import { renderApp } from '../test/renderApp.tsx'

async function running(week = 1) {
  setClock(at(4))
  const plan = await hypertrophy()
  const cycle = await startCycle(plan.id)
  if (week > 1) await goToWeek(cycle.id, week)
  return { plan, cycle }
}

const line = () => screen.queryByText('Deload week: go lighter too')
const goOn = () => screen.queryByRole('button', { name: /^Go on with/ })
const logSet = () => screen.findByRole('button', { name: 'Log set' })

/** Logs every Set of the Routine's one Exercise, which leads to the summary. */
async function finish(user: UserEvent, sets = 2) {
  for (let set = 1; set <= sets; set++) {
    await user.click(await logSet())
    if (set < sets) await screen.findByRole('button', { name: `Set ${set}, 8 reps` })
  }
  await screen.findByRole('list', { name: 'Logged' })
}

/** Starts the Routine at that index, and opens its logging screen. */
async function logging(plan: TestPlan, index = 0) {
  const session = await start(plan.routineIds[index]!)
  return { session, ...renderApp(paths.session(session.id)) }
}

describe('logging in the Deload week', () => {
  it('says to go lighter', async () => {
    const { plan } = await running(6)
    await logging(plan)
    await logSet()

    expect(line()).toBeTruthy()
  })

  it('says nothing of it in another week', async () => {
    const { plan } = await running(5)
    await logging(plan)
    await logSet()

    expect(line()).toBeNull()
  })
})

describe('the summary of a skill Session, right after finishing', () => {
  it('goes on with the hypertrophy Routine that is up next, with the Sets of this week', async () => {
    const { plan } = await running(2)
    const { user } = await logging(plan)
    await finish(user, 3)

    await user.click(await screen.findByRole('button', { name: 'Go on with Routine 2' }))

    expect(await screen.findByText('3 × 8–12')).toBeTruthy()
    expect(await sessionsOf(plan.routineIds[1]!)).toMatchObject([{ week: 2, planId: plan.id }])
  })

  it('keeps Home below it', async () => {
    const { plan } = await running()
    const { user } = await logging(plan)
    await finish(user)

    const button = await screen.findByRole('button', { name: 'Go on with Routine 2' })
    const done = screen.getByRole('link', { name: 'Done' })

    expect(button.compareDocumentPosition(done)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('is on a desktop too', async () => {
    const { plan } = await running()
    const session = await start(plan.routineIds[0]!)
    const { user } = renderApp(paths.session(session.id), { desktop: true })
    await finish(user)

    expect(await screen.findByRole('button', { name: 'Go on with Routine 2' })).toBeTruthy()
  })
})

describe('the summary does not offer to go on', () => {
  it('after a hypertrophy Session', async () => {
    const { plan } = await running()
    await train(plan.routineIds[0]!)
    const { user } = await logging(plan, 1)
    await finish(user)

    expect(goOn()).toBeNull()
  })

  it('when hypertrophy needs rest today', async () => {
    const { plan } = await running()
    await train(plan.routineIds[1]!)
    const { user } = await logging(plan)
    await finish(user)

    expect(goOn()).toBeNull()
  })

  it('when nothing was logged', async () => {
    const { plan } = await running()
    const { user } = await logging(plan)
    await user.click(await screen.findByRole('button', { name: 'All exercises' }))
    await user.click(await screen.findByRole('link', { name: 'Finish' }))
    await screen.findByRole('list', { name: 'Not logged' })

    expect(goOn()).toBeNull()
  })

  it('without a running Cycle', async () => {
    const { plan, cycle } = await running()
    await stopCycle(cycle.id)
    const { user } = await logging(plan)
    await finish(user)

    expect(goOn()).toBeNull()
  })

  it('when that Session finished the Cycle', async () => {
    const { plan } = await running(6)
    // From a Built-in plan, so that finishing it brings an advice.
    await changePlan(plan.id, { builtIn: 'front-lever-hypertrophy' })
    for (const index of [1, 2, 3]) await train(plan.routineIds[index]!)
    // The advice comes with the Session that started last.
    setClock(at(4) + 60_000)
    const { user } = await logging(plan)
    // The Deload week has one Set.
    await finish(user, 1)

    // The advice takes its place.
    expect(await screen.findByRole('button', { name: 'Not now' })).toBeTruthy()
    expect(goOn()).toBeNull()
  })

  it('when opened later, as from History or after a reload', async () => {
    const { plan } = await running()
    const session = await train(plan.routineIds[0]!)
    renderApp(paths.summary(session.id))
    await screen.findByRole('list', { name: 'Logged' })

    expect(goOn()).toBeNull()
  })
})
