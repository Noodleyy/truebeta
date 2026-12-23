import { clsx } from 'clsx'
import { Check, Flag, Minus, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useExercises, type Exercise } from '../../data/exercises.ts'
import { useRoutineNames } from '../../data/routines.ts'
import {
  addEmptySet,
  addSessionExercise,
  logSet,
  useLastSets,
  useSession,
  type Session,
} from '../../data/sessions.ts'
import { paths } from '../../routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { IconLink } from '../../ui/IconLink.tsx'
import { NumberField } from '../../ui/NumberField.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { SetButton } from '../../ui/SetButton.tsx'
import { AddExerciseSheet } from '../routine/AddExerciseSheet.tsx'
import { describeDose, describeRestAndTempo } from '../routine/dose.ts'
import { describeValues, measureTypes } from '../routine/measureTypes.ts'
import { useSave } from '../useSave.ts'
import { AddedWeight } from './AddedWeight.tsx'
import { sessionName } from './describeSession.ts'
import { ExerciseNote } from './ExerciseNote.tsx'
import { ExercisesButton } from './ExercisesButton.tsx'
import { isPlace, nextEmpty, startPlace, type Position } from './position.ts'
import { suggest } from './suggestion.ts'
import { StepPicker } from './StepPicker.tsx'
import { useSessionId } from './useSessionId.ts'

export function LogScreen() {
  const session = useSession(useSessionId())
  const exercises = useExercises()
  const routineNames = useRoutineNames()
  if (session === null) return <Navigate to={paths.home()} replace />
  if (!session || !exercises || !routineNames) return null
  if (session.exercises.length === 0) {
    return (
      <ChooseFirst
        key={session.id}
        sessionId={session.id}
        name={sessionName(session, routineNames)}
        exercises={exercises}
      />
    )
  }
  return <SessionLogger key={session.id} session={session} exercises={exercises} />
}

/** A Session without Exercises starts by choosing one. */
function ChooseFirst({
  sessionId,
  name,
  exercises,
}: {
  sessionId: string
  name: string
  exercises: Exercise[]
}) {
  const [choosing, setChoosing] = useState(true)
  const addButton = useRef<HTMLButtonElement>(null)
  return (
    <Screen title={name} back={paths.home()}>
      <div className="flex justify-center gap-4">
        <IconButton
          ref={addButton}
          name="Add exercise"
          Icon={Plus}
          variant="primary"
          onClick={() => setChoosing(true)}
        />
        <IconLink to={paths.summary(sessionId)} name="Finish" Icon={Flag} variant="secondary" />
      </div>
      {choosing && (
        <AddExerciseSheet
          exercises={exercises}
          fallbackFocus={addButton}
          onPick={async (exercise) => {
            await addSessionExercise(sessionId, exercise.id)
            setChoosing(false)
          }}
          onClose={() => setChoosing(false)}
        />
      )}
    </Screen>
  )
}

/** A whole number of at least one, or `undefined`. */
const toValue = (text: string) => (/^[1-9]\d*$/.test(text.trim()) ? Number(text) : undefined)

/** One Exercise fills the screen (docs/screens.md). */
function SessionLogger({ session, exercises }: { session: Session; exercises: Exercise[] }) {
  const navigate = useNavigate()
  // Where to carry on is read from the Sets, so it survives a reload.
  const [chosen, setPosition] = useState<Position>(() => startPlace(session.exercises))
  // The chosen Exercise can be gone, or not have arrived yet.
  const position = isPlace(session.exercises, chosen) ? chosen : startPlace(session.exercises)
  // A changed number, until it is confirmed. It belongs to one place only.
  const [draft, setDraft] = useState<{ place: string; text: string }>()
  const { error, save } = useSave()
  const lastByExercise = useLastSets(session)

  const index = session.exercises.findIndex((each) => each.id === position.exercise)
  const current = session.exercises[index]!
  const exercise = exercises.find((each) => each.id === current.exerciseId)
  const prescription = session.prescriptions.find((each) => each.id === current.prescriptionId)
  // Waited for, so that a number is never confirmed before last time's is known.
  const last = lastByExercise?.get(current.id)
  if (!exercise || !lastByExercise) return null

  const header = {
    title: exercise.name,
    back: paths.home(),
    action: (
      <ExercisesButton
        session={session}
        exercises={exercises}
        currentId={current.id}
        onPlace={setPosition}
      />
    ),
  }
  // Just added. The header stays, so that focus can return to its button after a change.
  if (!last) return <Screen {...header} />

  const logged = current.sets[position.set]
  const measureType = logged?.measureType ?? exercise.measureType
  const unit = measureTypes[measureType].label
  const restAndTempo = prescription && describeRestAndTempo(prescription)
  const { value: suggested, hint } = suggest(last, position.set, measureType, prescription?.amount)
  // Only a suggestion: it is not data until it is confirmed.
  const suggestion = logged?.value ?? suggested
  // Without one yet, the ladder was made after the Session started: it starts at the first step.
  const step = current.step ?? exercise.ladder?.[0]?.id
  const place = `${current.id}:${position.set}`
  const text = draft?.place === place ? draft.text : String(suggestion)
  const value = toValue(text)
  const changeDraft = (next: string) => setDraft({ place, text: next })

  const confirm = async () => {
    if (value === undefined) return
    const set = { measureType, value }
    await save(async () => {
      await logSet(session.id, current.id, position.set, set, step)
      setDraft(undefined)
      // Assigned by index: a Set added a moment ago may not be in `current` yet.
      const sets = [...current.sets]
      sets[position.set] = set
      const after = session.exercises.map((each) =>
        each.id === current.id ? { ...each, sets } : each,
      )
      const next = nextEmpty(after, position)
      if (next) setPosition(next)
      else await navigate(paths.summary(session.id))
    })
  }

  const addSet = () =>
    save(async () => {
      await addEmptySet(session.id, current.id)
      setPosition({ exercise: current.id, set: current.sets.length })
    })

  return (
    <Screen {...header}>
      <SessionProgress current={index} total={session.exercises.length} />
      <div className="text-center text-muted">
        {prescription && <p>{describeDose(prescription, exercise)}</p>}
        {restAndTempo && <p>{restAndTempo}</p>}
        {hint !== undefined && <p>Last time: {describeValues([hint], measureType)}</p>}
      </div>

      {/* Outside the form: its sheet has one of its own. */}
      <div className="flex flex-wrap justify-center gap-2">
        <AddedWeight
          key={current.id}
          sessionId={session.id}
          sessionExerciseId={current.id}
          value={current.addedWeight}
        />
        {exercise.ladder && exercise.ladder.length > 0 && (
          <StepPicker
            key={`step-${current.id}`}
            sessionId={session.id}
            sessionExerciseId={current.id}
            ladder={exercise.ladder}
            value={step}
          />
        )}
        <ExerciseNote
          key={`note-${current.id}`}
          sessionId={session.id}
          sessionExerciseId={current.id}
          value={current.note ?? ''}
        />
      </div>

      <form
        className="flex flex-1 flex-col items-center justify-between gap-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void confirm()
        }}
      >
        <div className="flex items-center justify-center gap-2">
          <IconButton
            name={`Decrease ${unit.toLowerCase()}`}
            Icon={Minus}
            onClick={() => changeDraft(String(Math.max(1, (value ?? suggestion) - 1)))}
          />
          <NumberField
            label={unit}
            value={text}
            onChange={(event) => changeDraft(event.target.value)}
          />
          <IconButton
            name={`Increase ${unit.toLowerCase()}`}
            Icon={Plus}
            onClick={() => changeDraft(String((value ?? suggestion) + 1))}
          />
        </div>
        {/* The field's own name says it to a screen reader. */}
        <p aria-hidden className="-mt-3 text-muted">
          {unit.toLowerCase()}
        </p>
        {value === undefined && <Alert>Enter a whole number, at least 1.</Alert>}

        <div role="group" aria-label="Sets" className="flex flex-wrap justify-center gap-2">
          {current.sets.map((set, index) => (
            <SetButton
              key={index}
              name={`Set ${index + 1}, ${
                set ? `${set.value} ${measureTypes[set.measureType].label.toLowerCase()}` : 'empty'
              }`}
              logged={set !== null}
              selected={index === position.set}
              onClick={() => setPosition({ exercise: current.id, set: index })}
            >
              {set ? set.value : index + 1}
            </SetButton>
          ))}
          <IconButton
            name="Add set"
            Icon={Plus}
            variant="quiet"
            className="rounded-full border-2 border-dashed border-edge"
            onClick={() => void addSet()}
          />
        </div>

        {error && <Alert>{error}</Alert>}
        <IconButton
          type="submit"
          name="Log set"
          Icon={Check}
          variant="primary"
          className="min-h-16 w-full"
          // Not `disabled`: it stays focusable, so that it can be found and explained.
          aria-disabled={value === undefined}
        />
      </form>
    </Screen>
  )
}

/** The Exercises of the Session as segments, filled up to the one on screen. */
function SessionProgress({ current, total }: { current: number; total: number }) {
  return (
    <div role="img" aria-label={`Exercise ${current + 1} of ${total}`} className="flex gap-1">
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={clsx(
            'flex-1 rounded-full border-t-8',
            index <= current ? 'border-accent' : 'border-fill',
          )}
        />
      ))}
    </div>
  )
}
