// A Front lever row with a Progress hint ready, for component tests.
import { vi } from 'vitest'
import { addStep, createExercise } from '../data/exercises.ts'
import { createRoutine } from '../data/routines.ts'
import { startSession, type Session } from '../data/sessions.ts'
import { db } from '../data/db.ts'
import { storedData } from './storedData.ts'
import { storeSessions } from './storedSessions.ts'

const record = (id: string, time: number) => ({
  id,
  createdAt: time,
  updatedAt: time,
  deletedAt: null,
})
const day = (of: number) => new Date(2026, 2, of, 12).getTime()

/**
 * "Pull day" with a Front lever row on Tuck and Advanced tuck, done twice with these reps, and a
 * Session of it started now, on 10 March.
 */
export async function aRow({
  reps = [12, 11],
  addedWeight,
  choice,
  deload,
}: { reps?: number[]; addedWeight?: number; choice?: 'off'; deload?: boolean } = {}) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(day(10))
  const { id } = await createExercise({ name: 'Front lever row', measureType: 'reps' })
  await addStep(id, 'Tuck')
  await addStep(id, 'Advanced tuck')
  const { exercises } = await storedData()
  const tuck = exercises[0]!.ladder![0]!.id
  const prescription = {
    id: 'p',
    exerciseId: id,
    sets: { min: 2, max: 2 },
    amount: { min: 8, max: 12 },
  }
  const routine = await createRoutine({
    name: 'Pull day',
    icon: 'power',
    colour: 2,
    prescriptions: [{ ...prescription, ...(choice && { progressHint: choice }) }],
  })
  const past = (of: number): Session => ({
    ...record(`s${of}`, day(of)),
    startedAt: day(of),
    note: '',
    routineId: routine.id,
    prescriptions: [prescription],
    exercises: [
      {
        id: `e${of}`,
        exerciseId: id,
        prescriptionId: 'p',
        step: tuck,
        ...(addedWeight !== undefined && { addedWeight }),
        sets: reps.map((value) => ({ measureType: 'reps' as const, value })),
      },
    ],
  })
  await storeSessions([past(3), past(6)])
  const session = await startSession(routine)
  if (!deload) return session
  await db.sessions.update(session.id, { deload })
  return { ...session, deload }
}
