import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { goToWeek, startCycle, stopCycle } from '../../data/cycles.ts'
import { at, hypertrophy, log, setClock, start, type TestPlan } from '../../test/cycles.ts'
import { renderApp } from '../../test/renderApp.tsx'

async function open(plan: TestPlan) {
  const app = renderApp(`/plans/${plan.id}`)
  await screen.findByRole('heading', { level: 1, name: 'Test plan' })
  return app
}

const earlier = () => screen.queryByRole('heading', { level: 2, name: 'Earlier cycles' })

describe('earlier Cycles on the page of a Plan', () => {
  it('opens a Cycle to what changed in it', async () => {
    setClock(at(4))
    const plan = await hypertrophy()
    const cycle = await startCycle(plan.id)
    await log(await start(plan.routineIds[0]!))
    setClock(at(11))
    await goToWeek(cycle.id, 3)
    await log(await start(plan.routineIds[0]!))
    await stopCycle(cycle.id)
    const { user } = await open(plan)

    expect(earlier()).toBeTruthy()
    await user.click(screen.getByText('Stopped in week 3'))

    const row = screen.getByText('Stopped in week 3').closest('details')!
    expect(within(row).getByText('4 Jan 2027 – 11 Jan 2027')).toBeTruthy()
    expect(within(row).getByRole('listitem').textContent).toBe('Pull-up8–12 repssame')
  })

  it('is not there while only the running Cycle has Sets', async () => {
    const plan = await hypertrophy()
    await startCycle(plan.id)
    await log(await start(plan.routineIds[0]!))
    await open(plan)

    expect(earlier()).toBeNull()
  })
})
