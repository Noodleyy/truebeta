import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { addBuiltInPlan, type CategoryChoice } from '../../data/addPlan.ts'
import { builtInPlans } from '../../data/builtInPlans.ts'
import { goToWeek, stopCycle } from '../../data/cycles.ts'
// eslint-disable-next-line no-restricted-imports -- to find the Plan and Cycle it made
import { db } from '../../data/db.ts'
import { readShareLink } from '../../data/shareLink.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine } from '../../test/routineSteps.ts'
import { storedData, storeOnPrescriptions } from '../../test/storedData.ts'

const [hypertrophy] = builtInPlans

/** "Front lever hypertrophy" with every category's first Exercise, in the given week. */
async function addPlan({ week = 1 } = {}) {
  const choices = Object.fromEntries(
    hypertrophy!.categories.map(({ id, exercises: [first] }): [string, CategoryChoice] => [
      id,
      { exercise: { name: first!.name }, ...(first!.startStep && { step: first!.startStep }) },
    ]),
  )
  const plan = await addBuiltInPlan(hypertrophy!, choices, { start: true })
  const [cycle] = await db.cycles.toArray()
  if (week > 1) await goToWeek(cycle!.id, week)
  return { plan, cycle: cycle! }
}

/** Opens the editor of "Hypertrophy 1": Pull-up 2,3,3,4,4,1 and Bodyweight row 2,2,3,3,4,1. */
async function openEditor(planId: string, { desktop = false } = {}) {
  const { routines } = (await db.plans.get(planId))!
  const id = routines[1]!.routineId
  const app = renderApp(`/routines/${id}`, { desktop })
  await screen.findByRole('heading', { level: 1, name: 'Edit routine' })
  return { ...app, routineId: id }
}

const row = (name: string) =>
  within(screen.getByRole('list', { name: 'Exercises' })).getByRole('button', {
    name: new RegExp(`^${name}`),
  })
const dialog = (name: string) => within(screen.getByRole('dialog', { name }))
const weeks = (sheet: ReturnType<typeof dialog>) =>
  Array.from({ length: 6 }, (_, at) =>
    Number(sheet.getByRole('status', { name: `Sets in week ${at + 1}` }).textContent),
  )

async function openSheet(user: UserEvent, name: string) {
  await user.click(row(name))
  return dialog(name)
}

const stored = async (routineId: string) =>
  (await storedData()).routines.find((each) => each.id === routineId)!.prescriptions

describe('the editor of a Routine of a Plan', () => {
  it('names the Plan and shows the Sets of the current week', async () => {
    const { plan } = await addPlan({ week: 2 })

    await openEditor(plan.id)

    expect(screen.getByText('Front lever hypertrophy')).toBeDefined()
    expect(screen.getByText('Shown with the sets of week 2')).toBeDefined()
    expect(row('Pull-up').textContent).toContain('3 × 8–12')
  })

  it('shows week 1 without a running Cycle, with no week as the current one', async () => {
    const { plan, cycle } = await addPlan({ week: 3 })
    await stopCycle(cycle.id)

    const { user } = await openEditor(plan.id)

    expect(screen.getByText('Shown with the sets of week 1')).toBeDefined()
    expect(row('Pull-up').textContent).toContain('2 × 8–12')
    const sheet = await openSheet(user, 'Pull-up')
    expect(sheet.queryByRole('group', { current: true })).toBeNull()
  })

  it('has the Sets of every week in place of the Sets, the current one marked', async () => {
    const { plan } = await addPlan({ week: 2 })
    const { user } = await openEditor(plan.id)

    const sheet = await openSheet(user, 'Pull-up')

    expect(weeks(sheet)).toEqual([2, 3, 3, 4, 4, 1])
    expect(sheet.queryByRole('status', { name: 'Sets from' })).toBeNull()
    expect(sheet.getByRole('group', { current: true })).toBe(
      sheet.getByRole('group', { name: 'Week 2' }),
    )
    expect(sheet.getByRole('group', { name: 'Week 6, Deload week' })).toBeDefined()
  })

  it('stores the changed Sets with the Routine, not before, and never below 1', async () => {
    const { plan } = await addPlan({ week: 2 })
    const { user, routineId } = await openEditor(plan.id)
    const before = await stored(routineId)
    const sheet = await openSheet(user, 'Pull-up')

    await user.click(sheet.getByRole('button', { name: 'More sets in week 2' }))
    await user.click(sheet.getByRole('button', { name: 'Fewer sets in week 6' }))
    await user.click(sheet.getByRole('button', { name: 'Fewer sets in week 1' }))
    await user.click(sheet.getByRole('button', { name: 'Done' }))

    expect(row('Pull-up').textContent).toContain('4 × 8–12')
    expect(await stored(routineId)).toEqual(before)
    await saveRoutine(user)
    await screen.findByRole('link', { name: 'New routine' })
    const [after] = await stored(routineId)
    expect(after!.sets).toEqual({ min: 1, max: 1 })
    expect(after!.laterSets!.map((each) => each!.min)).toEqual([4, 3, 4, 4, 1])
  })

  it('leaves a week as it was on minus at 1', async () => {
    const { plan } = await addPlan()
    const { user, routineId } = await openEditor(plan.id)
    await addNewExercise(user, 'Curl', 'Reps')
    const sheet = await openSheet(user, 'Curl')

    await user.click(sheet.getByRole('button', { name: 'Fewer sets in week 6' }))
    await user.click(sheet.getByRole('button', { name: 'Done' }))
    await saveRoutine(user)
    await screen.findByRole('link', { name: 'New routine' })

    expect((await stored(routineId)).at(-1)).not.toHaveProperty('laterSets')
  })

  it('changes only week 1 on plus there, also for weeks that follow it', async () => {
    const { plan } = await addPlan()
    const { user } = await openEditor(plan.id)
    await addNewExercise(user, 'Curl', 'Reps')
    const sheet = await openSheet(user, 'Curl')

    await user.click(sheet.getByRole('button', { name: 'More sets in week 1' }))

    expect(weeks(sheet)).toEqual([4, 3, 3, 3, 3, 1])
  })

  it('changes both ends of Sets that are a range', async () => {
    const { plan } = await addPlan()
    await storeOnPrescriptions({ sets: { min: 2, max: 3 } })
    const { user } = await openEditor(plan.id)
    const sheet = await openSheet(user, 'Pull-up')

    await user.click(sheet.getByRole('button', { name: 'More sets in week 1' }))

    expect(sheet.getByRole('status', { name: 'Sets in week 1' }).textContent).toBe('3–4')
  })

  it('takes a change in the panel to the draft at once', async () => {
    const { plan } = await addPlan({ week: 2 })
    const { user } = await openEditor(plan.id, { desktop: true })
    const panel = within(screen.getByRole('region', { name: 'Editing' }))

    await user.click(panel.getByRole('button', { name: 'More sets in week 2' }))

    expect(row('Pull-up').textContent).toContain('4 × 8–12')
  })

  it('gives an added Exercise Sets for every week, with 1 in the Deload week', async () => {
    const { plan } = await addPlan({ week: 6 })
    const { user } = await openEditor(plan.id)

    await addNewExercise(user, 'Curl', 'Reps')

    expect(row('Curl').textContent).toContain('1 × 5')
    expect(weeks(await openSheet(user, 'Curl'))).toEqual([3, 3, 3, 3, 3, 1])
  })

  it('keeps the Sets per week, the hint choice and the category on a swap', async () => {
    const { plan } = await addPlan()
    await storeOnPrescriptions({ progressHint: 'everySet' })
    const { user, routineId } = await openEditor(plan.id)
    const [before] = await stored(routineId)
    const sheet = await openSheet(user, 'Pull-up')

    await user.click(sheet.getByRole('button', { name: 'Swap Pull-up' }))
    const list = dialog('Swap Pull-up')
    await user.type(list.getByRole('textbox', { name: 'New exercise' }), 'Chin-up')
    await user.click(list.getByRole('radio', { name: 'Reps' }))
    await user.click(list.getByRole('button', { name: 'Create exercise' }))
    await screen.findByRole('dialog', { name: 'Chin-up' })
    expect(weeks(dialog('Chin-up'))).toEqual([2, 3, 3, 4, 4, 1])
    await user.click(dialog('Chin-up').getByRole('button', { name: 'Done' }))
    await saveRoutine(user)
    await screen.findByRole('link', { name: 'New routine' })

    const [after] = await stored(routineId)
    expect(after).toMatchObject({
      laterSets: before!.laterSets,
      category: 'vertical-pull',
      progressHint: 'everySet',
    })
  })

  it('drops the category on a swap to another Measure type', async () => {
    const { plan } = await addPlan()
    const { user, routineId } = await openEditor(plan.id)
    const sheet = await openSheet(user, 'Pull-up')

    await user.click(sheet.getByRole('button', { name: 'Swap Pull-up' }))
    const list = dialog('Swap Pull-up')
    await user.type(list.getByRole('textbox', { name: 'New exercise' }), 'Dead hang')
    await user.click(list.getByRole('radio', { name: 'Seconds' }))
    await user.click(list.getByRole('button', { name: 'Create exercise' }))
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Dead hang' })).getByRole('button', {
        name: 'Done',
      }),
    )
    await saveRoutine(user)
    await screen.findByRole('link', { name: 'New routine' })

    const [after] = await stored(routineId)
    expect(after!.category).toBeUndefined()
    expect(after!.laterSets).toHaveLength(5)
  })

  it('shares with the Sets of week 1 in week 3, and says so', async () => {
    const { plan } = await addPlan({ week: 3 })
    const { user } = await openEditor(plan.id)

    await user.click(screen.getByRole('button', { name: 'Share routine' }))

    expect(
      await screen.findByText('Only the sets of week 1 go along, not those of the other weeks.'),
    ).toBeDefined()
    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    await screen.findByRole('button', { name: 'Copied' })
    const url = await navigator.clipboard.readText()
    const read = await readShareLink(url.slice(url.indexOf('#') + 1))
    if (!('shared' in read)) throw new Error(read.problem)
    expect(read.shared.prescriptions.map((each) => each.sets)).toEqual([
      { min: 2, max: 2 },
      { min: 2, max: 2 },
    ])
  })

  it('keeps the Sets as they are for a Routine outside a Plan', async () => {
    const app = renderApp('/')
    await app.user.click(await screen.findByRole('link', { name: 'New routine' }))
    await app.user.type(await screen.findByRole('textbox', { name: 'Name' }), 'Core')
    await addNewExercise(app.user, 'Curl', 'Reps')
    await saveRoutine(app.user)
    await app.user.click(await screen.findByRole('link', { name: 'Core' }))
    // The Exercises load after the screen does.
    await screen.findByRole('list', { name: 'Exercises' })
    const sheet = await openSheet(app.user, 'Curl')

    expect(sheet.getByRole('status', { name: 'Sets from' }).textContent).toBe('3')
    expect(sheet.queryByRole('status', { name: 'Sets in week 1' })).toBeNull()
    expect(screen.queryByText(/Shown with the sets/)).toBeNull()
    await app.user.click(sheet.getByRole('button', { name: 'Close' }))
    await app.user.click(screen.getByRole('button', { name: 'Share routine' }))
    expect(await screen.findByRole('button', { name: 'Copy link' })).toBeDefined()
    expect(screen.queryByText(/Only the sets of week 1/)).toBeNull()
  })
})
