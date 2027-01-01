import { beforeEach, describe, expect, it } from 'vitest'
import { at, setClock, start, log, type TestPlan } from '../test/cycles.ts'
import { addBuiltInPlan } from './addPlan.ts'
import { pendingAdvice } from './advice.ts'
import { builtInPlans, type BuiltInPlan } from './builtInPlans.ts'
import { planCycles, runningCycle } from './cycleRules.ts'
import { answerAdvice, finishCycle, readCycleRecords, startCycle, stopCycle } from './cycles.ts'
import { db } from './db.ts'
import { categoryOptions } from './offeredPlans.ts'
import { readStored } from './addShared.ts'
import { deleteSession } from './sessions.ts'

const [hypertrophy, skill] = builtInPlans as [BuiltInPlan, BuiltInPlan]

let day = 4
beforeEach(async () => {
  day = 4
  setClock(at(day))
  await db.delete()
  await db.open()
})
/** A later moment, so that what is made next is newer. */
const later = (days = 1) => setClock(at((day += days)))

const add = async (builtIn: BuiltInPlan, isStarted = true): Promise<TestPlan> => {
  later()
  const choices = Object.fromEntries(
    builtIn.categories.map((each) => [
      each.id,
      {
        exercise: { name: each.exercises[0]!.name },
        ...(each.exercises[0]!.startStep && { step: each.exercises[0]!.startStep }),
      },
    ]),
  )
  const plan = await addBuiltInPlan(builtIn, choices, { start: isStarted })
  return { ...plan, routineIds: plan.routines.map((each) => each.routineId) }
}

const running = async (plan: TestPlan) =>
  runningCycle((await db.plans.get(plan.id))!, await readCycleRecords())

const finish = async (plan: TestPlan) => {
  later()
  await finishCycle((await running(plan))!.cycle.id)
}

const again = async (plan: TestPlan) => {
  later()
  await startCycle(plan.id)
}

const advice = async () => pendingAdvice(await db.plans.toArray(), await readCycleRecords())

describe('the advice after a finished Cycle', () => {
  it('says to do another hypertrophy Cycle after one', async () => {
    await finish(await add(hypertrophy))

    expect(await advice()).toMatchObject([
      {
        advised: 'again',
        text: '6 weeks done. Do it once more to build more muscle, before you go back to skill.',
      },
    ])
    expect((await advice())[0]).not.toHaveProperty('otherPlan')
  })

  it('says to change to skill from two in a row, and counts them', async () => {
    const plan = await add(hypertrophy)
    await finish(plan)
    await again(plan)
    await finish(plan)

    expect(await advice()).toMatchObject([
      {
        advised: 'change',
        text: 'That makes 2 in a row. Now use your new strength: go on with Front lever skill, 5 weeks.',
      },
    ])
  })

  it('says to do another skill Cycle after one, and asks from two in a row', async () => {
    const plan = await add(skill)
    await finish(plan)
    expect(await advice()).toMatchObject([
      { advised: 'again', text: '5 weeks done. Skill takes time, so do it once more.' },
    ])

    await again(plan)
    await finish(plan)
    expect(await advice()).toMatchObject([{ advised: 'ask', text: 'Are you getting better?' }])
  })

  it('is not changed by a stopped Cycle in between, or by months', async () => {
    const plan = await add(hypertrophy)
    await finish(plan)
    await again(plan)
    later()
    await stopCycle((await running(plan))!.cycle.id)
    later(100)
    await again(plan)
    await finish(plan)

    expect(await advice()).toMatchObject([{ advised: 'change' }])
  })

  it('counts over all Plans from the same Built-in plan, until another one comes between', async () => {
    await finish(await add(hypertrophy))
    const second = await add(hypertrophy)
    await finish(second)
    expect((await advice()).find((each) => each.plan.id === second.id)?.advised).toBe('change')

    await finish(await add(skill))
    await again(second)
    await finish(second)
    expect((await advice()).find((each) => each.plan.id === second.id)?.advised).toBe('again')
  })

  it('gives none for a stopped Cycle', async () => {
    const plan = await add(hypertrophy)
    await stopCycle((await running(plan))!.cycle.id)

    expect(await advice()).toEqual([])
  })

  it('knows the other Plan and whether it has a running Cycle', async () => {
    const other = await add(skill)
    await finish(await add(hypertrophy, false).then(async (plan) => (await again(plan), plan)))

    expect(await advice()).toMatchObject([{ otherPlan: { id: other.id, running: true } }])
  })

  it('is answered for good: deleting a Session does not bring the Cycle back', async () => {
    const plan = await add(hypertrophy)
    await db.plans.update(plan.id, { weeks: 1 })
    const sessions = []
    for (const routineId of plan.routineIds) {
      const session = await start(routineId)
      await log(session)
      sessions.push(session)
    }
    const [waiting] = await advice()
    expect(waiting?.lastSessionId).toBeDefined()

    later()
    await answerAdvice(waiting!.cycleId)
    await deleteSession(sessions[0]!.id)

    expect(await advice()).toEqual([])
    expect(await running(plan)).toBeUndefined()
  })

  it('is answered by another Cycle, and that one stays finished', async () => {
    const plan = await add(hypertrophy)
    await finish(plan)
    await again(plan)

    expect(await advice()).toEqual([])
    const [, first] = planCycles((await db.plans.get(plan.id))!, await readCycleRecords())
    expect(first).toMatchObject({ ended: 'finished', cycle: { adviceAnswered: true } })
  })

  it('is answered by adding the advised plan', async () => {
    await finish(await add(hypertrophy))
    await add(skill)

    expect(await advice()).toEqual([])
  })

  it('is answered by starting the other Plan', async () => {
    const other = await add(skill, false)
    await finish(await add(hypertrophy, false).then(async (plan) => (await again(plan), plan)))
    await again(other)

    expect(await advice()).toEqual([])
  })
})

describe('filling in the other plan', () => {
  const rows = hypertrophy.categories.find((each) => each.id === 'horizontal-pull')!

  const fill = async (plan: TestPlan) => {
    const routines = await db.routines.bulkGet(plan.routineIds)
    return categoryOptions(
      rows,
      await readStored(),
      routines.map((each) => each!),
    ).filled
  }

  it('takes the Exercise of the first Prescription, with its planned step', async () => {
    const plan = await add(hypertrophy)
    const own = (await db.exercises.toArray()).find((each) => each.name === 'Bodyweight row')!

    expect(await fill(plan)).toEqual({ key: own.id, step: 'Incline' })
  })

  it('takes the step of last time over the planned one', async () => {
    const plan = await add(hypertrophy)
    const session = await start(plan.routineIds[1]!)
    const own = (await db.exercises.toArray()).find((each) => each.name === 'Bodyweight row')!
    const horizontal = session.exercises.find((each) => each.exerciseId === own.id)!
    await db.sessions.update(session.id, {
      exercises: [
        {
          ...horizontal,
          step: own.ladder![1]!.id,
          sets: [{ measureType: 'reps', value: 8 }],
        },
      ],
    })

    expect(await fill(plan)).toMatchObject({ step: 'Horizontal' })
  })

  it("keeps the plan's own first choice without one of the right Measure type", async () => {
    const plan = await add(hypertrophy)
    await db.exercises.toCollection().modify({ measureType: 'seconds' })

    expect(await fill(plan)).toBeUndefined()
  })
})
