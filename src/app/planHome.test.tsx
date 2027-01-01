import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { finishCycle, goToWeek, startCycle, stopCycle } from '../data/cycles.ts'
import {
  addOwnRoutine,
  archivePlan,
  archiveRoutines,
  at,
  hypertrophy,
  renamePlan,
  setClock,
  skill,
  train,
  type TestPlan,
} from '../test/cycles.ts'
import { renderApp } from '../test/renderApp.tsx'
import { setVisibility } from '../test/setVisibility.ts'

const group = (name = 'Test plan') => screen.findByRole('region', { name: new RegExp(name) })

/** The Routines that are not up next, as their names are read. */
const others = (within_: HTMLElement) =>
  within(within_)
    .getAllByRole('listitem')
    .filter((item) => within(item).queryByRole('button'))
    .map((item) => within(item).getByRole('link').textContent)

async function running(week = 1): Promise<TestPlan> {
  setClock(at(4))
  const plan = await hypertrophy()
  const cycle = await startCycle(plan.id)
  if (week > 1) await goToWeek(cycle.id, week)
  return plan
}

describe('a Plan on Home', () => {
  it('has a group with its name and week, and a heading that opens it', async () => {
    const plan = await running(2)
    renderApp()

    const heading = await screen.findByRole('heading', { level: 2, name: /Test plan/ })

    expect(within(heading).getByText('Week 2 of 6')).toBeTruthy()
    expect(within(heading).getByRole('link').getAttribute('href')).toBe(`/plans/${plan.id}`)
  })

  it('shows the Routine that is up next large, with the dose of this week', async () => {
    await running(2)
    renderApp()
    const plan = within(await group())

    expect(plan.getByText('Up next')).toBeTruthy()
    expect(plan.getByRole('link', { name: /Up next Routine 1/ })).toBeTruthy()
    expect(plan.getByText('Pull-up')).toBeTruthy()
    expect(plan.getByText('3 × 8–12')).toBeTruthy()
    expect(plan.getByRole('button', { name: 'Start Routine 1' }).textContent).toBe('Start')
  })

  it('keeps the others small, in order, and marks those done this week', async () => {
    const plan = await running()
    await train(plan.routineIds[2]!)
    renderApp()

    expect(others(await group())).toEqual(['Routine 2', 'Routine 3, done this week', 'Routine 4'])
  })

  it.each(['Routine 1', 'Routine 2'])('starts %s with the Sets of this week', async (name) => {
    await running(2)
    const { user } = renderApp()

    await user.click(await screen.findByRole('button', { name: `Start ${name}` }))

    expect(await screen.findByText('3 × 8–12')).toBeTruthy()
  })

  it('says when what is left needs rest, and looks again when the athlete comes back', async () => {
    const plan = await running()
    // Both skill Routines and one for hypertrophy: what is left is hypertrophy.
    for (const index of [0, 1, 2]) await train(plan.routineIds[index]!)
    renderApp()
    expect(await screen.findByText('Up next, rest first')).toBeTruthy()

    vi.setSystemTime(at(6))
    await setVisibility('visible')

    expect(await screen.findByText('Up next')).toBeTruthy()
    await waitFor(() => expect(screen.queryByText('Up next, rest first')).toBeNull())
  })

  it('has a line in the Deload week', async () => {
    await running(6)
    renderApp()
    const plan = within(await group())

    expect(plan.getByText('Week 6 of 6 · Deload')).toBeTruthy()
    expect(plan.getByText('Deload week: 1 set of everything, and go lighter too.')).toBeTruthy()
  })

  it.each([
    ['never started', async () => {}],
    ['stopped', async (id: string) => stopCycle((await startCycle(id)).id)],
    ['finished', async (id: string) => finishCycle((await startCycle(id)).id)],
  ])('offers to start a Cycle when it was %s', async (_, arrange) => {
    setClock(at(4))
    await arrange((await hypertrophy()).id)
    // Later, so that the new Cycle is the one started last.
    vi.setSystemTime(at(5))
    const { user } = renderApp()
    const plan = within(await group())

    expect(others(await group())).toHaveLength(4)
    expect(plan.queryByText(/Week \d/)).toBeNull()
    expect(plan.queryByText(/Up next/)).toBeNull()

    await user.click(plan.getByRole('button', { name: 'Start cycle' }))

    expect(await plan.findByText('Week 1 of 6')).toBeTruthy()
    expect(await plan.findByText('Up next')).toBeTruthy()
    await waitFor(() =>
      expect(document.activeElement).toBe(plan.getByRole('button', { name: 'Start Routine 1' })),
    )
  })

  it('gives each Plan its own week', async () => {
    const first = await running(3)
    const second = await skill()
    await renamePlan(second.id, 'Other plan')
    await startCycle(second.id)
    renderApp()

    expect(within(await group()).getByText(`Week 3 of ${first.weeks}`)).toBeTruthy()
    expect(within(await group('Other plan')).getByText('Week 1 of 5')).toBeTruthy()
  })

  it('keeps the other Routines below, under a heading of their own', async () => {
    const plan = await running()
    await addOwnRoutine('Own routine', plan.routineIds[0]!)
    renderApp()

    const list = await screen.findByRole('list', { name: 'Other routines' })

    expect(screen.getByRole('heading', { level: 2, name: 'Other routines' })).toBeTruthy()
    expect(within(list).getAllByRole('listitem')).toHaveLength(1)
    expect(within(list).getByRole('link', { name: /Own routine/ })).toBeTruthy()
  })

  it.each([
    ['Archived', (plan: TestPlan) => archivePlan(plan.id)],
    ['without Routines', (plan: TestPlan) => archiveRoutines(plan.routineIds)],
  ])('is not shown when it is %s', async (_, arrange) => {
    const plan = await running()
    // Its Routine shows once the Plans are known.
    await addOwnRoutine('Own routine', plan.routineIds[0]!)
    await arrange(plan)
    renderApp()

    await screen.findByRole('link', { name: /Own routine/ })
    // No group of a Plan, and so no "Other routines" either.
    expect(screen.queryByRole('heading', { name: /Test plan|Other routines/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Start Routine/ })).toBeNull()
  })
})
