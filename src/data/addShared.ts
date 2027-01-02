// Adding a Shared Routine (docs/share-link.md). `addPlan.ts` matches Exercises by the same rules.
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.ts'
import type { Exercise, MeasureType, ProgressionStep } from './exercises.ts'
import { plannedStepIds } from './ladder.ts'
import { isLive } from './live.ts'
import { newRecord, updateRecord, type StoredRecord } from './records.ts'
import type { Prescription, Routine } from './routines.ts'
import { loggedSets, type Session } from './sessions.ts'
import type { SharedExercise, SharedRoutine } from './shareLink.ts'
import { write } from './storage.ts'

/** Names that differ only in capitals and outer spaces are one. */
export const comparable = (name: string) => name.trim().toLowerCase()

const sameName =
  ({ name }: { name: string }) =>
  (other: { name: string }) =>
    comparable(other.name) === comparable(name)

/** The name, or with the first number that none of the others that are not deleted has. */
export function freeName(wanted: string, others: (StoredRecord & { name: string })[]) {
  const taken = new Set(others.filter(isLive).map((other) => comparable(other.name)))
  let name = wanted
  for (let number = 2; taken.has(comparable(name)); number++) {
    name = `${wanted.trim()} (${number})`
  }
  return name
}

export interface Stored {
  exercises: Exercise[]
  routines: Routine[]
  sessions: Session[]
}

/** The start of the latest Session that logged a Set of it, or 0. */
function lastTrained(exerciseId: string, sessions: Session[]) {
  const starts = sessions
    .filter(
      (session) =>
        isLive(session) &&
        session.exercises.some(
          (each) => each.exerciseId === exerciseId && loggedSets(each).length > 0,
        ),
    )
    .map((session) => session.startedAt)
  return Math.max(0, ...starts)
}

/**
 * The athlete's Exercise of this name and Measure type. Of more than one: not Archived first, then
 * the one trained last, then the oldest.
 */
export function findOwn(
  theirs: Pick<SharedExercise, 'name' | 'measureType'>,
  { exercises, sessions }: Stored,
) {
  return exercises
    .filter(
      (each) => isLive(each) && each.measureType === theirs.measureType && sameName(theirs)(each),
    )
    .sort(
      (a, b) =>
        Number(!!a.archived) - Number(!!b.archived) ||
        lastTrained(b.id, sessions) - lastTrained(a.id, sessions) ||
        a.createdAt - b.createdAt,
    )[0]
}

const copyStep = ({ name }: ProgressionStep): ProgressionStep => ({ id: crypto.randomUUID(), name })

/**
 * The ladder with each planned step that it lacks, by name: right after the nearest easier step of
 * the sender's that it has, otherwise right before the nearest harder one, otherwise at the end.
 */
export function withPlanned(
  own: ProgressionStep[],
  theirs: ProgressionStep[],
  planned: Set<string>,
) {
  const ladder = [...own]
  const added: string[] = []
  const placeOf = (steps: ProgressionStep[]) =>
    steps.map((step) => ladder.findIndex(sameName(step))).find((at) => at >= 0)
  theirs.forEach((step, at) => {
    if (!planned.has(step.id) || ladder.some(sameName(step))) return
    const easier = placeOf(theirs.slice(0, at).reverse())
    const harder = placeOf(theirs.slice(at + 1))
    ladder.splice(easier === undefined ? (harder ?? ladder.length) : easier + 1, 0, copyStep(step))
    added.push(step.name)
  })
  return { ladder, added }
}

/** What adding does with one Exercise of the Shared Routine. */
export interface ExerciseChange {
  /** The athlete has it, so theirs is used. */
  own: boolean
  comesBack: boolean
  /** The names of the steps that their ladder gets. */
  addedSteps: string[]
  /** It does not use Added weight for them, so the planned one stays hidden. */
  hidesWeight: boolean
  /** Theirs of this name counts something else, so this one is added beside it. */
  otherMeasureType?: MeasureType
}

/**
 * What adding would do. The page says it beforehand, and `addSharedRoutine` carries it out. `picked`
 * holds the athlete's own Exercise for one of theirs, by its id, where the name does not decide.
 */
export function planAdding(
  shared: Pick<SharedRoutine, 'name' | 'exercises' | 'prescriptions'>,
  stored: Stored,
  picked: ReadonlyMap<string, Exercise> = new Map(),
) {
  const added: Exercise[] = []
  /** Of the athlete's own Exercises, by id. One that does not change is not in it. */
  const updates = new Map<string, { archived?: false; ladder?: ProgressionStep[] }>()
  const changes = new Map<string, ExerciseChange>()
  /** Which Exercise and steps each of the Shared Routine's became. */
  const ids = new Map<string, string>()

  for (const theirs of shared.exercises) {
    const prescriptions = shared.prescriptions.filter((each) => each.exerciseId === theirs.id)
    const steps = theirs.ladder ?? []
    const own = picked.get(theirs.id) ?? findOwn(theirs, stored)
    if (!own) {
      const { id, ladder, ...fields } = theirs
      const copied = ladder?.map(copyStep)
      const exercise = newRecord<Exercise>({ ...fields, ...(copied && { ladder: copied }) })
      added.push(exercise)
      ids.set(id, exercise.id)
      steps.forEach((step, at) => ids.set(step.id, copied![at]!.id))
      const other = stored.exercises.find((each) => isLive(each) && sameName(theirs)(each))
      changes.set(id, {
        own: false,
        comesBack: false,
        addedSteps: [],
        hidesWeight: false,
        ...(other && { otherMeasureType: other.measureType }),
      })
      continue
    }

    const before = updates.get(own.id)
    const current = before?.ladder ?? own.ladder ?? []
    // A ladder of their own only gets what is planned. Without one they get the whole ladder.
    const { ladder, added: addedSteps } =
      current.length > 0
        ? withPlanned(current, steps, new Set(plannedStepIds(prescriptions, theirs.id)))
        : { ladder: steps.map(copyStep), added: steps.map((step) => step.name) }
    steps.forEach((step, at) => {
      const match = current.length > 0 ? ladder.find(sameName(step)) : ladder[at]
      if (match) ids.set(step.id, match.id)
    })
    const comesBack = !!own.archived && !before
    if (comesBack || addedSteps.length > 0) {
      updates.set(own.id, {
        ...before,
        ...(comesBack && { archived: false }),
        ...(addedSteps.length > 0 && { ladder }),
      })
    }
    ids.set(theirs.id, own.id)
    changes.set(theirs.id, {
      own: true,
      comesBack,
      addedSteps,
      hidesWeight: !!own.noAddedWeight && prescriptions.some((each) => each.addedWeight),
    })
  }

  const prescriptions = shared.prescriptions.map(({ step, ...prescription }): Prescription => ({
    ...prescription,
    id: crypto.randomUUID(),
    exerciseId: ids.get(prescription.exerciseId)!,
    ...(step && { step: { from: ids.get(step.from)!, to: ids.get(step.to)! } }),
  }))
  const name = freeName(shared.name, stored.routines)
  return { name, added, updates, changes, prescriptions }
}

export type Adding = ReturnType<typeof planAdding> & {
  /** There is no Exercise, Routine, Session or Pancake measurement on this device. */
  withoutData: boolean
}

/** Inside a transaction, after `planAdding`. */
export async function storeExercises({ added, updates }: ReturnType<typeof planAdding>) {
  await db.exercises.bulkAdd(added)
  for (const [id, update] of updates) await updateRecord(db.exercises, id, update)
}

export async function readStored(): Promise<Stored> {
  return {
    exercises: await db.exercises.toArray(),
    routines: await db.routines.toArray(),
    sessions: await db.sessions.toArray(),
  }
}

/** `undefined` while loading. */
export function useAdding(shared: SharedRoutine): Adding | undefined {
  return useLiveQuery(async () => {
    const stored = await readStored()
    const { exercises, routines, sessions } = stored
    const measurements = await db.measurements.toArray()
    const withoutData = ![...exercises, ...routines, ...sessions, ...measurements].some(isLive)
    return { ...planAdding(shared, stored), withoutData }
  }, [shared])
}

/**
 * The Routine and everything new in it get new ids, so that a link never overwrites anything. All of
 * it is stored, or nothing. Gives the name that the Routine got.
 */
export function addSharedRoutine(shared: SharedRoutine): Promise<string> {
  return write(() =>
    db.transaction('rw', db.exercises, db.routines, db.sessions, async () => {
      // Worked out again: the page may be behind what is stored by now.
      const adding = planAdding(shared, await readStored())
      const { name, prescriptions } = adding
      await storeExercises(adding)
      const { icon, colour } = shared
      await db.routines.add(newRecord<Routine>({ name, icon, colour, prescriptions }))
      return name
    }),
  )
}
