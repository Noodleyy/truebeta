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
import { move } from '../../data/move.ts'
import { defaultRoutineIcon, type RoutineColour, type RoutineIcon } from '../../data/routineLook.ts'
import { plannedStepIds } from '../../data/ladder.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { ListRow } from '../../ui/ListRow.tsx'
import { ReorderList } from '../../ui/ReorderList.tsx'
import { RoutineBadgeButton } from '../../domain-ui/RoutineBadge.tsx'
import { Screen } from '../../domain-ui/Screen.tsx'
import { TextField } from '../../ui/TextField.tsx'
import { AddExerciseSheet } from '../../domain-ui/AddExerciseSheet.tsx'
import { putAwayState } from '../../domain-ui/usePutAway.ts'
import { useSave } from '../../ui/useSave.ts'
import { LookSheet } from './LookSheet.tsx'
import { describeDose } from '../../domain-ui/dose.ts'
import { measureTypes } from '../../domain-ui/measureTypes.ts'
import { PrescriptionSheet } from './PrescriptionSheet.tsx'

/** A draft of a Routine: nothing of it is stored until it is saved. */
export function RoutineEditor({
  routine,
  initialColour,
  exercises,
  onLeaving,
}: {
  routine?: Routine
  /** Its own, or the one the app picked for a new Routine. */
  initialColour: RoutineColour
  exercises: Exercise[]
  /** Called before the Routine is archived or deleted. */
  onLeaving?: () => void
}) {
  const navigate = useNavigate()
  const [name, setName] = useState(routine?.name ?? '')
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(routine?.prescriptions ?? [])
  const [icon, setIcon] = useState<RoutineIcon>(routine?.icon ?? defaultRoutineIcon)
  const [colour, setColour] = useState(initialColour)
  const [choosingLook, setChoosingLook] = useState(false)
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
    const fields = { name: name.trim(), icon, colour, prescriptions }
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
      colour={colour}
      action={putAwayButton}
    >
      <div className="flex items-end gap-2">
        <RoutineBadgeButton
          name="Icon and colour"
          icon={icon}
          colour={colour}
          onClick={() => setChoosingLook(true)}
        />
        <div className="min-w-0 flex-1">
          <TextField label="Name" value={name} onChange={(event) => setName(event.target.value)} />
        </div>
      </div>
      {nameMissing && !name.trim() && <Alert>Give the routine a name.</Alert>}

      {prescriptions.length > 0 && (
        <ReorderList
          label="Exercises"
          tone="card"
          items={prescriptions.flatMap((prescription) => {
            const exercise = exercises.find((each) => each.id === prescription.exerciseId)
            if (!exercise) return []
            const dose = describeDose(prescription, exercise)
            return [{ id: prescription.id, name: exercise.name, dose }]
          })}
          onMove={(moved, target, position) =>
            setPrescriptions((current) => move(current, moved, target, position))
          }
        >
          {(row) => (
            <ListRow className="min-w-0 flex-1" onClick={() => setOpenId(row.id)}>
              <span className="font-bold break-words">{row.name}</span>
              <span className="text-muted">{row.dose}</span>
            </ListRow>
          )}
        </ReorderList>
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
        shape="wide"
        Icon={Check}
        variant="routine"
        onClick={() => void saveRoutine()}
      />

      {choosingLook && (
        <LookSheet
          icon={icon}
          colour={colour}
          onIcon={setIcon}
          onColour={setColour}
          onClose={() => setChoosingLook(false)}
        />
      )}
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
