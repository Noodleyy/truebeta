import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { goToWeek, startCycle } from '../../data/cycles.ts'
import { hypertrophy } from '../../test/cycles.ts'
import { renderApp } from '../../test/renderApp.tsx'

describe('starting a Routine of a Plan from Home', () => {
  it('gives it the Sets of the current week', async () => {
    const plan = await hypertrophy()
    await goToWeek((await startCycle(plan.id)).id, 2)
    const { user } = renderApp()

    await user.click(await screen.findByRole('button', { name: 'Start Routine 1' }))

    expect(await screen.findByText('3 × 8–12')).toBeTruthy()
  })
})
