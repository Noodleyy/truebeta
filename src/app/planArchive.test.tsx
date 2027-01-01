// Archiving a Plan on its page, and bringing it back or deleting it on Home.
import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { startCycle } from '../data/cycles.ts'
import { at, archiveRoutines, hypertrophy, setClock, train } from '../test/cycles.ts'
import { renderApp } from '../test/renderApp.tsx'

const click = async (user: UserEvent, name: string) =>
  user.click(await screen.findByRole('button', { name }))
const home = () => screen.findByRole('heading', { level: 1, name: 'Home' })
const planHeading = () => screen.queryByRole('heading', { name: /Test plan/ })
const week = () => screen.findByText('Week 1 of 6')
const noUndo = () =>
  waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull())
const archivedGroup = async (user: UserEvent) => {
  const summary = await screen.findByText('Archived')
  await user.click(summary)
  return within(summary.closest('details')!)
}

async function running() {
  setClock(at(4))
  const plan = await hypertrophy()
  await startCycle(plan.id)
  return plan
}

/** Archives the Plan on its page, and ends up on Home. */
async function archive() {
  const plan = await running()
  const app = renderApp(`/plans/${plan.id}`)
  await click(app.user, 'Archive plan')
  await home()
  await screen.findByText('Archived')
  return { ...app, plan }
}

describe('archiving a Plan', () => {
  it('makes one item of it in the Archived group, and says so', async () => {
    const { user } = await archive()

    expect(await screen.findByText('Test plan archived')).toBeTruthy()
    await waitFor(() => expect(planHeading()).toBeNull())
    await waitFor(() => expect(screen.queryByRole('link', { name: /Routine 1/ })).toBeNull())
    const group = await archivedGroup(user)
    expect(group.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Test plan Plan with 4 routines',
    ])
  })

  it('is undone with the Cycle running', async () => {
    const { user } = await archive()

    await click(user, 'Undo')

    await week()
    await waitFor(() => expect(screen.queryByText('Archived')).toBeNull())
    await noUndo()
  })

  it('brings it back from the group, without a running Cycle', async () => {
    const { user } = await archive()

    await archivedGroup(user)
    await click(user, 'Bring back Test plan')

    expect(await screen.findByRole('button', { name: 'Start cycle' })).toBeTruthy()
    await waitFor(() => expect(planHeading()).not.toBeNull())
    await noUndo()
  })

  it('keeps a Routine that was Archived by itself out of the item, and still so', async () => {
    const plan = await running()
    await archiveRoutines([plan.routineIds[1]!])
    const { user } = renderApp(`/plans/${plan.id}`)
    await click(user, 'Archive plan')
    await home()

    const group = await archivedGroup(user)
    expect(group.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Test plan Plan with 3 routines',
    ])
    await click(user, 'Bring back Test plan')

    await screen.findByRole('button', { name: 'Start cycle' })
    expect(
      (await archivedGroup(user)).getByRole('button', { name: 'Bring back Routine 2' }),
    ).toBeTruthy()
  })
})

describe('deleting an Archived Plan', () => {
  it('asks nothing, says so, and puts the focus on Undo', async () => {
    const { user } = await archive()

    await archivedGroup(user)
    await click(user, 'Delete Test plan')

    expect(await screen.findByText('Test plan deleted')).toBeTruthy()
    await waitFor(() => expect(screen.queryByText('Archived')).toBeNull())
    await waitFor(() => expect(planHeading()).toBeNull())
    await waitFor(() => expect(screen.queryByRole('link', { name: /Routine 1/ })).toBeNull())
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Undo' })),
    )
  })

  it('is undone into the Archived group', async () => {
    const { user } = await archive()
    await archivedGroup(user)
    await click(user, 'Delete Test plan')
    await screen.findByText('Test plan deleted')

    await click(user, 'Undo')

    const group = await archivedGroup(user)
    expect(group.getByRole('button', { name: 'Bring back Test plan' })).toBeTruthy()
    await noUndo()
  })

  it('keeps the Sessions, with the name of the Plan', async () => {
    const plan = await running()
    await train(plan.routineIds[0]!)
    const { user } = renderApp(`/plans/${plan.id}`)
    await click(user, 'Archive plan')
    await home()
    await archivedGroup(user)
    await click(user, 'Delete Test plan')
    await screen.findByText('Test plan deleted')

    await user.click(screen.getByRole('link', { name: 'History' }))

    expect(await screen.findByText(/Test plan/)).toBeTruthy()
  })
})

describe('one Routine of a Plan', () => {
  const inPlan = async () =>
    within(await screen.findByRole('region', { name: /Test plan/ })).queryByRole('link', {
      name: /Routine 2/,
    })

  it.each([
    ['archived', 'Archive routine', true],
    ['deleted', 'Delete routine', false],
  ])('is %s as any other, and rejoins when it comes back', async (how, button, trained) => {
    const plan = await running()
    if (trained) await train(plan.routineIds[1]!)
    const { user } = renderApp(`/routines/${plan.routineIds[1]}`)

    await click(user, button)

    await screen.findByText(`Routine 2 ${how}`)
    await week()
    await waitFor(async () => expect(await inPlan()).toBeNull())

    await click(user, 'Undo')

    await waitFor(async () => expect(await inPlan()).not.toBeNull())
  })
})
