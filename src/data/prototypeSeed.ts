// PROTOTYPE for issue 22, never merged. Sample data for an empty try-out site.
import { db } from './db.ts'
import type { Exercise } from './exercises.ts'
import type { Routine } from './routines.ts'
import type { Session } from './sessions.ts'
import { routineColours, routineIcons } from './routineLook.ts'

const day = 24 * 60 * 60 * 1000

export async function seedPrototype() {
  if ((await db.routines.count()) > 0) return
  const now = Date.now()
  const stamp = { createdAt: now, updatedAt: now, deletedAt: null }
  const exercises: Exercise[] = [
    ['Pull-up', 'reps'],
    ['Push-up', 'reps'],
    ['Dead hang', 'seconds'],
    ['Front lever tuck', 'seconds'],
    ['Pistol squat', 'reps'],
    ['Hamstring stretch', 'seconds'],
    ['Pike compression', 'reps'],
    ['Plank', 'seconds'],
    ['Lock-off', 'seconds'],
    ['Ring row', 'reps'],
  ].map(([name, measureType]) => ({
    ...stamp,
    id: crypto.randomUUID(),
    name: name as string,
    measureType: measureType as Exercise['measureType'],
  }))
  const routines: Routine[] = [
    'Finger strength',
    'Pull day',
    'Core',
    'Stretching',
    'Legs',
    'Warm-up',
    'Antagonists',
    'Endurance',
  ].map((name, index) => ({
    ...stamp,
    createdAt: now + index,
    id: crypto.randomUUID(),
    name,
    icon: routineIcons[index % routineIcons.length] ?? 'strength',
    colour: routineColours[index % routineColours.length] ?? 1,
    prescriptions: [0, 1, 2, 3].map((offset) => ({
      id: crypto.randomUUID(),
      exerciseId: exercises[(index + offset) % exercises.length]?.id ?? '',
      sets: { min: 3, max: 3 },
      amount: { min: 6, max: 10 },
      rest: { min: 90, max: 120 },
    })),
  }))
  const sessions: Session[] = Array.from({ length: 40 }, (_, index) => {
    const routine = routines[index % routines.length] as Routine
    return {
      ...stamp,
      id: crypto.randomUUID(),
      startedAt: now - (index + 1) * 2 * day,
      note: '',
      routineId: routine.id,
      prescriptions: routine.prescriptions,
      exercises: routine.prescriptions.map((prescription, place) => ({
        id: crypto.randomUUID(),
        exerciseId: prescription.exerciseId,
        prescriptionId: prescription.id,
        sets: [0, 1, 2].map((set) => ({
          measureType:
            exercises.find((each) => each.id === prescription.exerciseId)?.measureType ?? 'reps',
          value: 12 - Math.floor(index / 6) + ((index + place) % 3) - set,
        })),
      })),
    }
  })
  await db.transaction('rw', db.exercises, db.routines, db.sessions, async () => {
    await db.exercises.bulkAdd(exercises)
    await db.routines.bulkAdd(routines)
    await db.sessions.bulkAdd(sessions)
  })
}
