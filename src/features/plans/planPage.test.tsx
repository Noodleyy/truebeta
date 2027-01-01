import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { goToWeek, startCycle } from '../../data/cycles.ts'
import { builtInPlans } from '../../data/builtInPlans.ts'
import { currentWeek, hypertrophy, trainWeek, type TestPlan } from '../../test/cycles.ts'
import { changePlan, storedEnds, storedSets } from '../../test/plans.ts'
import { renderApp } from '../../test/renderApp.tsx'

/** In week 3 of 6, with week 1 and 2 passed. */
async function inWeek3() {
  const plan = await hypertrophy()
  const cycle = await startCycle(plan.id)
  await goToWeek(cycle.id, 3)
  return { plan, cycle }
}

async function open(plan: TestPlan) {
  const app = renderApp(`/plans/${plan.id}`)
  await screen.findByRole('heading', { level: 1, name: 'Test plan' })
  return app
}

const week = (name: string) => screen.getByRole('button', { name })
const routine = (name: string) => within(screen.getByRole('region', { name }))
const setsIn = (name: string, inWeek: number) =>
  routine(name).getByRole('status', { name: `Sets of Pull-up in week ${inWeek}` }).textContent

describe('the page of a Plan', () => {
  it('shows the weeks, with those passed, the current one and the Deload week', async () => {
    const { plan } = await inWeek3()
    await open(plan)

    const weeks = within(screen.getByRole('list', { name: 'Weeks of the plan' }))
    expect(weeks.getAllByRole('button').map((each) => each.getAttribute('aria-label'))).toEqual([
      'Week 1, done',
      'Week 2, done',
      'Week 3, this week',
      'Week 4',
      'Week 5',
      'Week 6, deload',
    ])
    expect(week('Week 3, this week').getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('You are here')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Go to this week' })).toBeNull()
  })

  it('shows another week without changing the Cycle', async () => {
    const { plan } = await inWeek3()
    await trainWeek({ ...plan, routineIds: plan.routineIds.slice(0, 1) })
    const { user } = await open(plan)
    expect(routine('Routine 1').getByText('Done this week')).toBeTruthy()

    await user.click(week('Week 1, done'))

    expect(screen.getByRole('heading', { level: 2, name: 'Week 1 of 6' })).toBeTruthy()
    expect(setsIn('Routine 1', 1)).toBe('2')
    expect(routine('Routine 1').getByText('2 × 8–12')).toBeTruthy()
    expect(screen.queryByText('Done this week')).toBeNull()
    expect(screen.queryByText('You are here')).toBeNull()
    expect((await currentWeek(plan.id))!.week).toBe(3)
  })

  it('changes the Sets of one week only, at least 1, and stores it', async () => {
    const { plan } = await inWeek3()
    const { user } = await open(plan)
    const press = (name: string) => user.click(routine('Routine 1').getByRole('button', { name }))

    // The later weeks are left out, apart from week 2: they stay as they were.
    await user.click(week('Week 1, done'))
    await press('Increase sets of Pull-up in week 1')
    await press('Increase sets of Pull-up in week 1')
    await waitFor(() => expect(setsIn('Routine 1', 1)).toBe('4'))
    expect(await storedSets(plan.routineIds[0]!, 6)).toEqual([4, 3, 2, 2, 2, 1])

    await user.click(week('Week 6, deload'))
    await press('Decrease sets of Pull-up in week 6')
    await press('Increase sets of Pull-up in week 6')
    await waitFor(() => expect(setsIn('Routine 1', 6)).toBe('2'))
    expect(await storedSets(plan.routineIds[0]!, 6)).toEqual([4, 3, 2, 2, 2, 2])
  })

  it('goes to another week, which starts fresh', async () => {
    const { plan } = await inWeek3()
    await trainWeek({ ...plan, routineIds: plan.routineIds.slice(0, 1) })
    const { user } = await open(plan)

    await user.click(week('Week 5'))
    expect(
      screen.getByText('The week you go to starts fresh. Everything you logged stays.'),
    ).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Go to this week' }))

    expect(await screen.findByText('You are here')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(week('Week 5, this week')))
    const state = await currentWeek(plan.id)
    expect([state!.week, state!.done.size]).toEqual([5, 0])
  })

  it('stops the Cycle, and starts one in week 1', async () => {
    const { plan } = await inWeek3()
    const { user } = await open(plan)
    expect(screen.queryByRole('button', { name: 'Finish cycle' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Start cycle' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Stop cycle' }))

    const startButton = await screen.findByRole('button', { name: 'Start cycle' })
    expect(screen.queryByText('You are here')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Go to this week' })).toBeNull()
    expect(await storedEnds()).toEqual(['stopped'])
    // The page stays at the week it showed.
    await waitFor(() => expect(document.activeElement).toBe(week('Week 3')))

    await user.click(startButton)

    await waitFor(() => expect(document.activeElement).toBe(week('Week 1, this week')))
    expect((await currentWeek(plan.id))!.week).toBe(1)
  })

  it('finishes the Cycle in the Deload week and goes to Home', async () => {
    const { plan, cycle } = await inWeek3()
    await goToWeek(cycle.id, 6)
    const { user } = await open(plan)
    expect(screen.getByRole('heading', { level: 2, name: 'Week 6 of 6 · Deload' })).toBeTruthy()
    expect(screen.getByText('Deload week: 1 set of everything, and go lighter too.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Stop cycle' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Finish cycle' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Home' })).toBeTruthy()
    expect(await storedEnds()).toEqual(['finished'])
    expect(await currentWeek(plan.id)).toBeUndefined()
  })

  it('opens how the plan works', async () => {
    const plan = await hypertrophy()
    const [builtIn] = builtInPlans
    await changePlan(plan.id, { builtIn: builtIn!.id })
    const { user } = await open(plan)

    await user.click(screen.getByText('How this plan works'))

    expect(screen.getByText(builtIn!.summary)).toBeTruthy()
    expect(screen.getByText(builtIn!.points[0]!.text)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Video' }).getAttribute('href')).toBe(
      builtIn!.credit.links[0]!.href,
    )
  })

  it('counts as Home in the navigation', async () => {
    const plan = await hypertrophy()
    renderApp(`/plans/${plan.id}`, { desktop: true })
    await screen.findByRole('heading', { level: 1, name: 'Test plan' })

    const home = within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
      name: 'Home',
    })
    expect(home.getAttribute('aria-current')).toBe('page')
  })

  it.each([
    ['unknown', () => Promise.resolve('nothing')],
    [
      'deleted',
      async () => {
        const plan = await hypertrophy()
        await changePlan(plan.id, { deletedAt: Date.now() })
        return plan.id
      },
    ],
    [
      'Archived',
      async () => {
        const plan = await hypertrophy()
        await changePlan(plan.id, { archived: true })
        return plan.id
      },
    ],
  ])('leads to Home for a Plan that is %s', async (_, make) => {
    renderApp(`/plans/${await make()}`)

    expect(await screen.findByRole('heading', { level: 1, name: 'Home' })).toBeTruthy()
    expect(window.location.pathname).toBe('/')
  })
})
