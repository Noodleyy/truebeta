import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { goToWeek, startCycle } from '../data/cycles.ts'
import { paths } from '../domain-ui/routes.ts'
import {
  archivePlan,
  at,
  deletePlan,
  forgetPlanOfSession,
  hypertrophy,
  setClock,
  train,
} from '../test/cycles.ts'
import { renderApp } from '../test/renderApp.tsx'

/** A Session of a new Plan, in that week of its Cycle, or without a running one. */
async function trained(week: number | undefined) {
  setClock(at(4))
  const plan = await hypertrophy()
  if (week !== undefined) {
    const cycle = await startCycle(plan.id)
    if (week > 1) await goToWeek(cycle.id, week)
  }
  return { plan, session: await train(plan.routineIds[0]!) }
}

const historyRow = async () =>
  within(await screen.findByRole('list', { name: 'Sessions' })).getByRole('link')

describe.each([
  [2, 'Test plan · Week 2'],
  [6, 'Test plan · Deload week'],
  [undefined, 'Test plan'],
])('a Session of a Plan in week %s', (week, line) => {
  it('has the Plan below its name in History', async () => {
    await trained(week)
    renderApp('/history')

    const row = await historyRow()

    expect(within(row).getByText(line)).toBeTruthy()
    // Read between the name and the date.
    expect(row.textContent).toContain(`Routine 1 ${line} Mon`)
  })

  it('has the Plan below its name on the summary', async () => {
    const { session } = await trained(week)
    renderApp(paths.summary(session.id))

    await screen.findByRole('heading', { level: 1, name: 'Routine 1' })

    expect(screen.getByText(line)).toBeTruthy()
  })
})

describe("today's Session of a Plan", () => {
  it('has the name of the Plan in Continue on Home', async () => {
    await trained(2)
    renderApp()

    const link = await screen.findByRole('link', { name: 'Continue' })

    expect(within(link.parentElement!).getByText('Test plan')).toBeTruthy()
  })

  it('has the name of the Plan in the sidebar, also in the name of the link', async () => {
    await trained(2)
    renderApp('/', { desktop: true })

    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Routine 1 Test plan Continue' })).toBeTruthy(),
    )
  })
})

describe('the name of the Plan', () => {
  it.each([
    ['Archived', archivePlan],
    ['deleted', deletePlan],
  ])('stays on a Session of a Plan that is %s', async (_, putAway) => {
    const { plan } = await trained(2)
    await putAway(plan.id)
    renderApp('/history')

    expect(within(await historyRow()).getByText('Test plan · Week 2')).toBeTruthy()
  })

  it('is not on a Session without a Plan', async () => {
    const { session } = await trained(2)
    await forgetPlanOfSession(session.id)
    renderApp('/history')

    expect((await historyRow()).textContent).toMatch(/^Routine 1\s*Mon/)
  })
})
