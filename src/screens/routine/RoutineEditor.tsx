import { Check, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { Exercise } from '../../data/exercises.ts'
import {
  createRoutine,
  updateRoutine,
  type Prescription,
  type Routine,
} from '../../data/routines.ts'
import { paths } from '../../routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { TextField } from '../../ui/TextField.tsx'
import { AddExerciseSheet } from './AddExerciseSheet.tsx'
import { useSave } from '../useSave.ts'
import { describeDose } from './dose.ts'
import { PrescriptionSheet } from './PrescriptionSheet.tsx'

/** A draft of a Routine: nothing of it is stored until it is saved. */
export function RoutineEditor({
  routine,
  exercises,
}: {
  routine?: Routine
  exercises: Exercise[]
}) {
  const navigate = useNavigate()
  const [name, setName] = useState(routine?.name ?? '')
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(routine?.prescriptions ?? [])
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState<string>()
  const [nameMissing, setNameMissing] = useState(false)
  const { error, save } = useSave()
  const open = prescriptions.find((each) => each.id === openId)
  const openExercise = exercises.find((each) => each.id === open?.exerciseId)

  const add = (exercise: Exercise) => {
    const amount = exercise.measureType === 'reps' ? 5 : 10
    setPrescriptions((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        exerciseId: exercise.id,
        sets: { min: 3, max: 3 },
        amount: { min: amount, max: amount },
      },
    ])
    setAdding(false)
  }

  const saveRoutine = async () => {
    if (!name.trim()) return setNameMissing(true)
    const fields = { name: name.trim(), prescriptions }
    await save(async () => {
      await (routine ? updateRoutine(routine.id, fields) : createRoutine(fields))
      await navigate(paths.home())
    })
  }

  return (
    <Screen title={routine ? 'Edit routine' : 'New routine'} back={paths.home()}>
      <TextField label="Name" value={name} onChange={(event) => setName(event.target.value)} />
      {nameMissing && !name.trim() && <Alert>Give the routine a name.</Alert>}

      {prescriptions.length > 0 && (
        <ul aria-label="Exercises" className="divide-y divide-edge rounded-2xl bg-card">
          {prescriptions.map((prescription) => {
            const exercise = exercises.find((each) => each.id === prescription.exerciseId)
            if (!exercise) return null
            return (
              <li key={prescription.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(prescription.id)}
                  className="flex min-h-14 w-full cursor-pointer flex-col items-start justify-center px-4 py-2 text-left -outline-offset-2"
                >
                  <span className="font-bold break-words">{exercise.name}</span>
                  <span className="text-muted">
                    {describeDose(prescription, exercise.measureType)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex justify-center">
        <IconButton name="Add exercise" Icon={Plus} onClick={() => setAdding(true)} />
      </div>
      {error && <Alert>{error}</Alert>}
      <IconButton
        name="Save routine"
        Icon={Check}
        variant="primary"
        onClick={() => void saveRoutine()}
      />

      {adding && (
        <AddExerciseSheet exercises={exercises} onPick={add} onClose={() => setAdding(false)} />
      )}
      {open && openExercise && (
        <PrescriptionSheet
          prescription={open}
          exercise={openExercise}
          onDone={(changed) => {
            setPrescriptions((current) =>
              current.map((each) => (each.id === changed.id ? changed : each)),
            )
            setOpenId(undefined)
          }}
          onRemove={() => {
            setPrescriptions((current) => current.filter((each) => each.id !== open.id))
            setOpenId(undefined)
          }}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </Screen>
  )
}
