import { Archive, Check, Plus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { putAway, useUsedIds } from '../../data/archive.ts'
import type { Exercise } from '../../data/exercises.ts'
import {
  createRoutine,
  updateRoutine,
  type Prescription,
  type Routine,
} from '../../data/routines.ts'
import { plannedStepIds } from '../../data/ladder.ts'
import { paths } from '../../routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { ListRow } from '../../ui/ListRow.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { TextField } from '../../ui/TextField.tsx'
import { AddExerciseSheet } from './AddExerciseSheet.tsx'
import { putAwayState } from '../usePutAway.ts'
import { useSave } from '../useSave.ts'
import { describeDose } from './dose.ts'
import { measureTypes } from './measureTypes.ts'
import { PrescriptionSheet } from './PrescriptionSheet.tsx'

/** A draft of a Routine: nothing of it is stored until it is saved. */
export function RoutineEditor({
  routine,
  exercises,
  onLeaving,
}: {
  routine?: Routine
  exercises: Exercise[]
  /** Called before the Routine is archived or deleted. */
  onLeaving?: () => void
}) {
  const navigate = useNavigate()
  const [name, setName] = useState(routine?.name ?? '')
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(routine?.prescriptions ?? [])
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState<string>()
  const [nameMissing, setNameMissing] = useState(false)
  const { error, save } = useSave()
  const used = useUsedIds()
  const openPrescription = prescriptions.find((each) => each.id === openId)
  const openExercise = exercises.find((each) => each.id === openPrescription?.exerciseId)
  const addButton = useRef<HTMLButtonElement>(null)

  const add = (exercise: Exercise) => {
    const amount = measureTypes[exercise.measureType].defaultAmount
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

  const putRoutineAway = ({ id, name }: Routine) =>
    save(async () => {
      onLeaving?.()
      const state = putAwayState(await putAway('routine', id, name))
      await navigate(paths.home(), { replace: true, state })
    })

  // Not before it is known which of the two it is.
  const inUse = routine !== undefined && used?.routine.has(routine.id)
  const putAwayButton = routine && !routine.archived && used && (
    <IconButton
      name={inUse ? 'Archive routine' : 'Delete routine'}
      Icon={inUse ? Archive : Trash2}
      variant="quiet"
      onClick={() => void putRoutineAway(routine)}
    />
  )

  return (
    <Screen
      title={routine ? 'Edit routine' : 'New routine'}
      back={paths.home()}
      action={putAwayButton}
    >
      <TextField label="Name" value={name} onChange={(event) => setName(event.target.value)} />
      {nameMissing && !name.trim() && <Alert>Give the routine a name.</Alert>}

      {prescriptions.length > 0 && (
        <ul aria-label="Exercises" className="divide-y divide-edge rounded-2xl bg-card">
          {prescriptions.map((prescription) => {
            const exercise = exercises.find((each) => each.id === prescription.exerciseId)
            if (!exercise) return null
            return (
              <li key={prescription.id}>
                <ListRow onClick={() => setOpenId(prescription.id)}>
                  <span className="font-bold break-words">{exercise.name}</span>
                  <span className="text-muted">{describeDose(prescription, exercise)}</span>
                </ListRow>
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex justify-center">
        <IconButton
          ref={addButton}
          name="Add exercise"
          Icon={Plus}
          onClick={() => setAdding(true)}
        />
      </div>
      {error && <Alert>{error}</Alert>}
      <IconButton
        name="Save routine"
        Icon={Check}
        variant="primary"
        onClick={() => void saveRoutine()}
      />

      {adding && (
        <AddExerciseSheet
          exercises={exercises}
          draftIds={new Set(prescriptions.map((each) => each.exerciseId))}
          onPick={add}
          onClose={() => setAdding(false)}
        />
      )}
      {openPrescription && openExercise && (
        <PrescriptionSheet
          prescription={openPrescription}
          fallbackFocus={addButton}
          exercise={openExercise}
          draftStepIds={new Set(plannedStepIds(prescriptions, openExercise.id))}
          onDone={(changed) => {
            setPrescriptions((current) =>
              current.map((each) => (each.id === changed.id ? changed : each)),
            )
            setOpenId(undefined)
          }}
          onRemove={() => {
            setPrescriptions((current) => current.filter((each) => each.id !== openPrescription.id))
            setOpenId(undefined)
          }}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </Screen>
  )
}
