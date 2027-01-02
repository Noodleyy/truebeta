import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Exercise } from '../data/exercises.ts'
import { makeShareLink } from '../data/shareLink.ts'
import { day, measure } from '../test/pancake.ts'
import { renderApp } from '../test/renderApp.tsx'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(day(3, 10))
})

const heading = (name: string, level = 1) => screen.findByRole('heading', { level, name })
const trainingPlans = () => screen.findByRole('region', { name: 'Training plans' })

describe('the pancake on Home', () => {
  it('invites at the bottom with the training plans, and leads to the Pancake page', async () => {
    const { user } = renderApp('/')

    const row = within(await trainingPlans()).getByRole('link', { name: /^Pancake/ })
    expect(row.textContent).toBe('Pancake Measure how deep you get, or make a plan')
    await user.click(row)

    await heading('Pancake')
  })

  it('is where all of its screens belong in the navigation', async () => {
    const { id } = await measure(day(1, 3), 79)

    renderApp(`/pancake/measurements/${id}`, { desktop: true })

    await heading('3 January')
    const nav = screen.getByRole('navigation', { name: 'Main' })
    const home = within(nav).getByRole('link', { name: /Home/ })
    expect(home.getAttribute('aria-current')).toBe('page')
  })

  it.each([
    [79, '79° on 3 January'],
    [undefined, 'Chest and belly on the floor on 3 January'],
  ])('shows the latest result', async (angle, text) => {
    await measure(day(1, 3), angle, angle === undefined ? { touchPoints: ['chest', 'belly'] } : {})

    renderApp('/')

    const row = await within(await trainingPlans()).findByRole('link', { name: /on 3 January/ })
    expect(row.textContent).toBe(`Pancake ${text}`)
  })

  it('no longer says that everything stays on this device once something was measured', async () => {
    await measure(day(1, 3), 79)

    renderApp('/')

    await screen.findByRole('link', { name: /on 3 January/ })
    await screen.findByRole('link', { name: 'Your first routine' })
    expect(screen.queryByText('Everything stays on this device.')).toBeNull()
  })
})

describe('Progress', () => {
  it('has one row on top once there is a measurement, which leads to the Pancake page', async () => {
    await measure(day(1, 3), 79)
    const { user } = renderApp('/progress')

    const row = await screen.findByRole('link', { name: /^Pancake/ })
    expect(row.textContent).toBe('Pancake 79° on 3 January')
    expect(screen.queryByText('Your progress will show up here.')).toBeNull()
    await user.click(row)

    await heading('Pancake')
  })

  it('has none without', async () => {
    renderApp('/progress')

    await screen.findByText('Your progress will show up here.')
    expect(screen.queryByRole('link', { name: /^Pancake/ })).toBeNull()
  })
})

describe('the page of a Shared Routine', () => {
  it('takes a measurement as data on this device', async () => {
    const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }
    const pullUp: Exercise = { ...stamp, id: 'pull', name: 'Pull-up', measureType: 'reps' }
    const routine = {
      ...stamp,
      id: 'shared',
      name: 'Pull day',
      icon: 'power' as const,
      colour: 2 as const,
      prescriptions: [
        { id: '1', exerciseId: 'pull', sets: { min: 3, max: 3 }, amount: { min: 5, max: 5 } },
      ],
    }
    const { url } = await makeShareLink('/shared', routine, [pullUp], 7, new Date())
    await measure(day(1, 3), 79)

    renderApp(url)

    await heading('Pull day', 2)
    await waitFor(() => expect(screen.getByText('New')).toBeDefined())
    expect(screen.queryByText(/TrueBeta is a free tracker/)).toBeNull()
  })
})
