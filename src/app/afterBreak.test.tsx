// The question after a break, on Home.
import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { goToWeek, readCycleRecords, startCycle } from '../data/cycles.ts'
import { at, currentWeek, hypertrophy, setClock, skill, train, renamePlan } from '../test/cycles.ts'
import { renderApp } from '../test/renderApp.tsx'
import { setVisibility } from '../test/setVisibility.ts'

/** A Plan with a Cycle in `week`, last trained on 4 January, opened 18 days later. */
async function afterBreak(week: number) {
  setClock(at(4))
  const plan = await hypertrophy()
  await goToWeek((await startCycle(plan.id)).id, week)
  await train(plan.routineIds[0]!)
  vi.setSystemTime(at(22))
  return plan
}

const question = () => screen.findByRole('region', { name: 'Welcome back Test plan' })

const answers = (card: HTMLElement) =>
  within(card)
    .getAllByRole('button')
    .map((button) => button.textContent)

/** Waits until the question is gone and the focus is on the heading of the Plan. */
async function answered() {
  await waitFor(() => expect(screen.queryByText('Welcome back')).toBeNull())
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('link', { name: /^Test plan/ })),
  )
}

describe('the question after a break', () => {
  it('says how long it was and offers the three ways to go on', async () => {
    await afterBreak(3)
    renderApp()

    const card = await question()

    expect(
      within(card).getByText(
        /It has been 18 days since your last workout of .* How do you want to go on\?/,
      ).textContent,
    ).toBe('It has been 18 days since your last workout of Test plan. How do you want to go on?')
    expect(answers(card)).toEqual([
      'Go on with week 3',
      'Go back to week 2',
      'Start again from week 1',
    ])
  })

  it('has one choice less in week 2, where two are the same', async () => {
    await afterBreak(2)
    renderApp()

    expect(answers(await question())).toEqual(['Go on with week 2', 'Start again from week 1'])
  })

  it('offers to finish the Cycle in the Deload week', async () => {
    await afterBreak(6)
    renderApp()

    expect(answers(await question())).toEqual([
      'Go on with week 6',
      'Finish cycle',
      'Start again from week 1',
    ])
  })

  it.each([
    ['Go on with week 3', 3],
    ['Go back to week 2', 2],
    ['Start again from week 1', 1],
  ])('does what "%s" says, and does not ask again', async (name, week) => {
    const plan = await afterBreak(3)
    const { user } = renderApp()

    await user.click(within(await question()).getByRole('button', { name }))

    await answered()
    expect(await screen.findByText(`Week ${week} of 6`)).toBeTruthy()
    // Only going on leaves what was done in the week.
    const done = (await currentWeek(plan.id))!.done
    expect(done.size).toBe(week === 3 ? 1 : 0)
    vi.setSystemTime(at(23))
    await setVisibility('visible')
    expect(screen.queryByText('Welcome back')).toBeNull()
  })

  it('finishes the Cycle', async () => {
    await afterBreak(6)
    const { user } = renderApp()

    await user.click(within(await question()).getByRole('button', { name: 'Finish cycle' }))

    await answered()
    expect(await screen.findByRole('button', { name: 'Start cycle' })).toBeTruthy()
    expect((await readCycleRecords()).cycles.map((cycle) => cycle.ended)).toEqual(['finished'])
  })

  it('goes with this week when the athlete just trains', async () => {
    const plan = await afterBreak(3)
    const { user } = renderApp()
    await question()

    await user.click(screen.getByRole('button', { name: 'Start Routine 2' }))
    await user.click(await screen.findByRole('button', { name: 'Log set' }))
    await screen.findByRole('button', { name: /^Set 1, \d/ })
    await user.click(screen.getByRole('link', { name: 'Home' }))

    expect(await screen.findByText('Week 3 of 6')).toBeTruthy()
    expect(screen.queryByText('Welcome back')).toBeNull()
    expect(await currentWeek(plan.id)).toMatchObject({ week: 3 })
  })

  it('does not hold back the backup notice, and stands above it', async () => {
    await afterBreak(3)
    renderApp()

    const card = await question()
    const notice = await screen.findByRole('button', { name: 'Save backup' })

    expect(card.compareDocumentPosition(notice)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('comes when the athlete comes back to the app, not while they look at it', async () => {
    const plan = await afterBreak(3)
    vi.setSystemTime(at(18))
    renderApp()
    await screen.findByText('Week 3 of 6')

    vi.setSystemTime(at(19))
    // A change of the data is shown, and still as of when Home was opened.
    await renamePlan(plan.id, 'Renamed plan')
    await screen.findByRole('link', { name: /Renamed plan/ })
    expect(screen.queryByText('Welcome back')).toBeNull()

    await setVisibility('visible')

    expect(await screen.findByText(/It has been 15 days/)).toBeTruthy()
  })

  it('asks for each Plan on its own', async () => {
    await afterBreak(3)
    vi.setSystemTime(at(4))
    const other = await skill()
    await renamePlan(other.id, 'Other plan')
    await goToWeek((await startCycle(other.id)).id, 2)
    await train(other.routineIds[0]!)
    vi.setSystemTime(at(22))
    const { user } = renderApp()

    await user.click(within(await question()).getByRole('button', { name: 'Go on with week 3' }))

    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Welcome back Test plan' })).toBeNull(),
    )
    expect(screen.getByRole('region', { name: 'Welcome back Other plan' })).toBeTruthy()
  })
})
