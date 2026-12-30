// Adding a Shared Routine (docs/share-link.md).
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.ts'
import type { Exercise } from './exercises.ts'
import { isLive } from './live.ts'
import { newRecord } from './records.ts'
import type { Routine } from './routines.ts'
import type { SharedRoutine } from './shareLink.ts'
import { write } from './storage.ts'

/** Names that differ only in capitals and outer spaces are one. */
const comparable = (name: string) => name.trim().toLowerCase()

function freeName(wanted: string, routines: Routine[]) {
  const taken = new Set(routines.filter(isLive).map((routine) => comparable(routine.name)))
  let name = wanted
  for (let number = 2; taken.has(comparable(name)); number++) {
    name = `${wanted.trim()} (${number})`
  }
  return name
}

/** What adding would do. The page says it beforehand, and `addSharedRoutine` carries it out. */
export function planAdding(shared: SharedRoutine, routines: Routine[]) {
  return { name: freeName(shared.name, routines) }
}

export type Adding = ReturnType<typeof planAdding> & {
  /** There is no Exercise, Routine or Session on this device. */
  withoutData: boolean
}

/** `undefined` while loading. */
export function useAdding(shared: SharedRoutine): Adding | undefined {
  return useLiveQuery(async () => {
    const routines = await db.routines.toArray()
    const withoutData =
      !routines.some(isLive) &&
      !(await db.exercises.toArray()).some(isLive) &&
      !(await db.sessions.toArray()).some(isLive)
    return { ...planAdding(shared, routines), withoutData }
  }, [shared])
}

/** A copy of the Exercise with ids of its own, and which new step each of its steps became. */
function copyExercise({ id, ladder, ...fields }: SharedRoutine['exercises'][number]) {
  const steps = new Map(ladder?.map((step) => [step.id, crypto.randomUUID()]))
  const exercise = newRecord<Exercise>({
    ...fields,
    ...(ladder && { ladder: ladder.map((step) => ({ ...step, id: steps.get(step.id)! })) }),
  })
  return [id, { exercise, steps }] as const
}

/**
 * Everything gets new ids, so that a link never overwrites anything. All of it is stored, or nothing.
 * Gives the name that the Routine got.
 */
export function addSharedRoutine(shared: SharedRoutine): Promise<string> {
  return write(() =>
    db.transaction('rw', db.exercises, db.routines, async () => {
      // Worked out again: the page may be behind what is stored by now.
      const { name } = planAdding(shared, await db.routines.toArray())
      const copies = new Map(shared.exercises.map(copyExercise))
      const prescriptions = shared.prescriptions.map(({ step, ...prescription }) => {
        const { exercise, steps } = copies.get(prescription.exerciseId)!
        return {
          ...prescription,
          id: crypto.randomUUID(),
          exerciseId: exercise.id,
          ...(step && { step: { from: steps.get(step.from)!, to: steps.get(step.to)! } }),
        }
      })
      await db.exercises.bulkAdd([...copies.values()].map((copy) => copy.exercise))
      const { icon, colour } = shared
      await db.routines.add(newRecord<Routine>({ name, icon, colour, prescriptions }))
      return name
    }),
  )
}
