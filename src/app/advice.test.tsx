import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { addBuiltInPlan } from '../data/addPlan.ts'
import { builtInPlans, type BuiltInPlan } from '../data/builtInPlans.ts'
import { runningCycle } from '../data/cycleRules.ts'
import { finishCycle, goToWeek, readCycleRecords, startCycle } from '../data/cycles.ts'
import { at, log, setClock, start } from '../test/cycles.ts'
import { firstChoices } from '../test/builtInPlans.ts'
import { renderApp } from '../test/renderApp.tsx'

const [hypertrophy, skill] = builtInPlans as [BuiltInPlan, BuiltInPlan]

let day = 4
beforeEach(() => {
  day = 4
  setClock(at(day))
})
const later = () => setClock(at(++day))

async function add(builtIn: BuiltInPlan) {
  later()
  return addBuiltInPlan(builtIn, firstChoices(builtIn), { start: true })
}

type Added = Awaited<ReturnType<typeof add>>

const running = async (plan: Added) => runningCycle(plan, await readCycleRecords())

/** Trains the first Routine and finishes the Cycle. */
async function finish(plan: Added) {
  later()
  const session = await start(plan.routines[0]!.routineId)
  await log(session)
  await finishCycle((await running(plan))!.cycle.id)
  return session
}

async function finishTwice(builtIn: BuiltInPlan) {
  const plan = await add(builtIn)
  await finish(plan)
  later()
  await startCycle(plan.id)
  return { plan, session: await finish(plan) }
}

const card = (name = 'Front lever hypertrophy') =>
  screen.findByRole('region', { name: `${name} is finished` })
const noCard = () =>
  waitFor(() => expect(screen.queryByRole('region', { name: /is finished/ })).toBeNull())
const buttons = (advice: HTMLElement) =>
  within(advice)
    .getAllByRole('button')
    .map((each) => each.textContent)
const focused = () => document.activeElement?.textContent

describe('the advice on Home', () => {
  it('advises another cycle, with the other plan below it and Not now', async () => {
    await finish(await add(hypertrophy))
    renderApp()
    const advice = await card()

    expect(within(advice).getByText(/^6 weeks done\./)).toBeTruthy()
    expect(buttons(advice)).toEqual([
      'Start another cycle',
      'Add Front lever skill instead',
      'Not now',
    ])
    expect(within(advice).getByText('What changed').closest('details')!.open).toBe(false)
  })

  it('advises the other plan from two in a row', async () => {
    await finishTwice(hypertrophy)
    renderApp()

    expect(buttons(await card())).toEqual([
      'Add Front lever skill',
      'Another hypertrophy cycle instead',
      'Not now',
    ])
  })

  it('asks after two skill Cycles, with what changed open', async () => {
    await finishTwice(skill)
    renderApp()
    const advice = await card('Front lever skill')

    expect(within(advice).getByText('Are you getting better?')).toBeTruthy()
    expect(within(advice).getByText('What changed').closest('details')!.open).toBe(true)
    expect(buttons(advice)).toEqual([
      'Yes, another skill cycle',
      'No, back to hypertrophy',
      'Not now',
    ])
  })

  it('goes with Not now, and the focus moves to the Plan', async () => {
    const plan = await add(hypertrophy)
    await finish(plan)
    const { user } = renderApp()

    await user.click(within(await card()).getByRole('button', { name: 'Not now' }))

    await noCard()
    await waitFor(() => expect(focused()).toMatch(/^Front lever hypertrophy/))
    expect(screen.getByRole('button', { name: 'Start cycle' })).toBeTruthy()
  })

  it('stands above the question after a break of another Plan', async () => {
    const other = await add(skill)
    const cycle = (await running(other))!.cycle.id
    await goToWeek(cycle, 3)
    await log(await start(other.routines[0]!.routineId))
    const plan = await add(hypertrophy)
    later()
    await startCycle(plan.id)
    setClock(at((day += 20)))
    await finish(plan)
    renderApp()

    const advice = await card()
    const question = await screen.findByRole('region', { name: /Welcome back/ })

    expect(advice.compareDocumentPosition(question)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('starts another cycle', async () => {
    const plan = await add(hypertrophy)
    await finish(plan)
    const { user } = renderApp()

    await user.click(within(await card()).getByRole('button', { name: 'Start another cycle' }))

    await noCard()
    await waitFor(async () => expect(await running(plan)).toBeTruthy())
  })

  it('opens the other Plan while that one runs', async () => {
    const other = await add(skill)
    const plan = await add(hypertrophy)
    later()
    await startCycle(plan.id)
    await finish(plan)
    const { user } = renderApp()

    await user.click(
      within(await card()).getByRole('button', { name: 'Start Front lever skill instead' }),
    )

    await waitFor(() => expect(window.location.pathname).toBe(`/plans/${other.id}`))
    expect(await running(other)).toMatchObject({ week: 1 })
  })

  it('stays when the page of the other plan is only opened, which is filled in', async () => {
    await finish(await add(hypertrophy))
    const { user } = renderApp()

    await user.click(
      within(await card()).getByRole('button', { name: 'Add Front lever skill instead' }),
    )
    expect(
      await screen.findByText('Filled in with what you do now. You can still change it.'),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: /Bodyweight row.*Incline/ })).toBeTruthy()

    await user.click(screen.getByRole('link', { name: 'Back' }))
    expect(await card()).toBeTruthy()

    await user.click(
      within(await card()).getByRole('button', { name: 'Add Front lever skill instead' }),
    )
    await user.click(await screen.findByRole('button', { name: 'Add plan' }))

    expect(await screen.findByRole('region', { name: /^Front lever skill/ })).toBeTruthy()
    await noCard()
  })
})

describe('the advice on the summary', () => {
  it('stands on that of the last Session, until it is answered', async () => {
    const plan = await add(hypertrophy)
    const session = await finish(plan)
    const { user } = renderApp(`/sessions/${session.id}/summary`)

    await user.click(within(await card()).getByRole('button', { name: 'Not now' }))

    await noCard()
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Done' })),
    )
  })

  it('goes Home once a cycle started', async () => {
    const plan = await add(hypertrophy)
    const session = await finish(plan)
    const { user } = renderApp(`/sessions/${session.id}/summary`)

    await user.click(within(await card()).getByRole('button', { name: 'Start another cycle' }))

    await waitFor(() => expect(window.location.pathname).toBe('/'))
  })

  it('is not on that of an earlier Session, or on the logging screen', async () => {
    const plan = await add(hypertrophy)
    later()
    const first = await start(plan.routines[0]!.routineId)
    await log(first)
    await finish(plan)
    const { user } = renderApp(`/sessions/${first.id}/summary`)

    await screen.findByRole('list', { name: 'Logged' })
    await noCard()

    await user.click(screen.getByRole('link', { name: 'Edit session' }))
    await noCard()
  })
})
