import { clsx } from 'clsx'
import { Check, Eraser, Flag, Minus, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { useExercises, type Exercise } from '../../data/exercises.ts'
import { useRoutinesById } from '../../data/routines.ts'
import {
  addEmptySet,
  addSessionExercise,
  logSet,
  takeBackSet,
  useLastSets,
  useSession,
  type Session,
} from '../../data/sessions.ts'
import type { RoutineColour } from '../../data/routineLook.ts'
import { paths } from '../../routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { IconLink } from '../../ui/IconLink.tsx'
import { NumberField } from '../../ui/NumberField.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { SetButton } from '../../ui/SetButton.tsx'
import { useBusy } from '../../update/useBusy.ts'
import { AddExerciseSheet } from '../routine/AddExerciseSheet.tsx'
import { describeDose, describeRestAndTempo } from '../routine/dose.ts'
import { describeValues, measureTypes } from '../routine/measureTypes.ts'
import { useSave } from '../useSave.ts'
import { AddedWeight } from './AddedWeight.tsx'
import { sessionName, sessionRoutine } from './describeSession.ts'
import { ExerciseNote } from './ExerciseNote.tsx'
import { ExercisesButton } from './ExercisesButton.tsx'
import {
  finishedState,
  hasExerciseOf,
  nextEmpty,
  placeIn,
  startPlace,
  type FromSummary,
  type Position,
} from './position.ts'
import { isTakenBack, RemovedMessage, type Removed } from './RemovedMessage.tsx'
import { suggest } from './suggestion.ts'
import { StepPicker } from './StepPicker.tsx'
import { useSessionId } from './useSessionId.ts'

export function LogScreen() {
  useBusy()
  const id = useSessionId()
  return <SessionScreen key={id} id={id} />
}

function SessionScreen({ id }: { id: string }) {
  const session = useSession(id)
  const exercises = useExercises()
  const routines = useRoutinesById()
  // Kept here, because removing the only Exercise changes the screen.
  const [removed, setRemoved] = useState<Removed>()
  if (session === null) return <Navigate to={paths.home()} replace />
  if (!session || !exercises || !routines) return null
  const colour = sessionRoutine(session, routines)?.colour
  if (session.exercises.length === 0) {
    return (
      <ChooseFirst
        sessionId={session.id}
        name={sessionName(session, routines)}
        colour={colour}
        exercises={exercises}
        removed={removed}
        onRemoved={setRemoved}
      />
    )
  }
  return (
    <SessionLogger
      session={session}
      colour={colour}
      exercises={exercises}
      removed={removed}
      onRemoved={setRemoved}
    />
  )
}

/** How the summary opened this screen, if it did. Back then leads there, not Home. */
function useFromSummary(sessionId: string) {
  const from = useLocation().state as FromSummary | null
  return { from, back: from?.fromSummary ? paths.summary(sessionId) : paths.home() }
}

/** A Session without Exercises starts by choosing one. */
function ChooseFirst({
  sessionId,
  name,
  colour,
  exercises,
  removed,
  onRemoved,
}: {
  sessionId: string
  name: string
  colour: RoutineColour | undefined
  exercises: Exercise[]
  removed: Removed | undefined
  onRemoved: (removed: Removed | undefined) => void
}) {
  // The sheet would cover the way to undo.
  const [choosing, setChoosing] = useState(!removed)
  const addButton = useRef<HTMLButtonElement>(null)
  const { back } = useFromSummary(sessionId)
  return (
    <Screen title={name} back={back} colour={colour}>
      <RemovedMessage
        sessionId={sessionId}
        removed={removed}
        onUndone={() => onRemoved(undefined)}
      />
      <div className="flex justify-center gap-4">
        <IconButton
          ref={addButton}
          name="Add exercise"
          Icon={Plus}
          variant="routine"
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
function SessionLogger({
  session,
  colour,
  exercises,
  removed,
  onRemoved,
}: {
  session: Session
  colour: RoutineColour | undefined
  exercises: Exercise[]
  removed: Removed | undefined
  onRemoved: (removed: Removed | undefined) => void
}) {
  const navigate = useNavigate()
  const { from, back } = useFromSummary(session.id)
  // Where to carry on is read from the Sets, so it survives a reload.
  const [chosen, setPosition] = useState<Position>(() => {
    const asked = session.exercises.find((each) => each.id === from?.sessionExerciseId)
    return asked ? placeIn(asked) : startPlace(session.exercises)
  })
  // The chosen Exercise can be gone, or not have arrived yet.
  const position = hasExerciseOf(session.exercises, chosen) ? chosen : startPlace(session.exercises)
  // Once the athlete has moved on, a reload must not jump back to the Exercise the summary opened.
  const movedOn =
    from?.sessionExerciseId !== undefined && from.sessionExerciseId !== chosen.sessionExerciseId
  useEffect(() => {
    const state: FromSummary = { fromSummary: true }
    if (movedOn) void navigate(paths.session(session.id), { replace: true, state })
  }, [movedOn, navigate, session.id])
  // A changed number, until it is confirmed. It belongs to one place only.
  const [draft, setDraft] = useState<{ place: string; text: string }>()
  const { error, save } = useSave()
  const undoButton = useRef<HTMLButtonElement>(null)
  // The button that took the Set back is gone: the way to undo it is next.
  useEffect(() => {
    if (isTakenBack(removed)) undoButton.current?.focus()
  }, [removed])
  // After undoing, the message is gone too: the focus goes to the Set that is back.
  const selectedSet = useRef<HTMLButtonElement>(null)
  const focusPlace = useRef<Position>(undefined)
  useEffect(() => {
    const wanted = focusPlace.current
    if (
      wanted?.sessionExerciseId !== position.sessionExerciseId ||
      wanted.set !== position.set ||
      !selectedSet.current
    )
      return
    selectedSet.current.focus()
    focusPlace.current = undefined
  })
  const lastByExercise = useLastSets(session)

  const exerciseIndex = session.exercises.findIndex(
    (each) => each.id === position.sessionExerciseId,
  )
  const current = session.exercises[exerciseIndex]!
  const exercise = exercises.find((each) => each.id === current.exerciseId)
  const prescription = session.prescriptions.find((each) => each.id === current.prescriptionId)
  // Waited for, so that a number is never confirmed before last time's is known.
  const last = lastByExercise?.get(current.id)
  if (!exercise || !lastByExercise) return null

  const header = {
    title: exercise.name,
    back,
    colour,
    action: (
      <ExercisesButton
        session={session}
        exercises={exercises}
        currentId={current.id}
        onPlace={setPosition}
        onRemoved={onRemoved}
        onSwapped={(sessionExerciseId) => {
          // Its place is no longer where the Set was.
          if (isTakenBack(removed) && removed.sessionExerciseId === sessionExerciseId)
            onRemoved(undefined)
        }}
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
      // A correction changes the value only: what it was done on stays as it was.
      await logSet(session.id, current.id, position.set, set, logged ? undefined : step)
      setDraft(undefined)
      onRemoved(undefined)
      // Assigned by index: a Set added a moment ago may not be in `current` yet.
      const sets = [...current.sets]
      sets[position.set] = set
      const after = session.exercises.map((each) =>
        each.id === current.id ? { ...each, sets } : each,
      )
      const next = nextEmpty(after, position)
      if (next) setPosition(next)
      else await navigate(paths.summary(session.id), { state: finishedState(from) })
    })
  }

  // Without a question first: the message offers to undo it.
  const takeBack = () =>
    save(async () => {
      if (!logged) return
      await takeBackSet(session.id, current.id, position.set)
      setDraft(undefined)
      onRemoved({
        sessionExerciseId: current.id,
        name: exercise.name,
        index: position.set,
        set: logged,
      })
    })

  const addSet = () =>
    save(async () => {
      await addEmptySet(session.id, current.id)
      setPosition({ sessionExerciseId: current.id, set: current.sets.length })
    })

  return (
    <Screen {...header}>
      <RemovedMessage
        sessionId={session.id}
        removed={removed}
        undoRef={undoButton}
        onUndone={(place) => {
          if (isTakenBack(removed)) focusPlace.current = place
          // A number typed into the emptied place must not replace what comes back.
          setDraft(undefined)
          onRemoved(undefined)
          setPosition(place)
        }}
      />
      <SessionProgress current={exerciseIndex} total={session.exercises.length} />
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
              ref={index === position.set ? selectedSet : undefined}
              name={`Set ${index + 1}, ${
                set ? `${set.value} ${measureTypes[set.measureType].label.toLowerCase()}` : 'empty'
              }`}
              logged={set !== null}
              selected={index === position.set}
              onClick={() => setPosition({ sessionExerciseId: current.id, set: index })}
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
        <div className="flex w-full items-center gap-2">
          {logged && (
            <IconButton
              name={`Take back set ${position.set + 1}`}
              Icon={Eraser}
              variant="quiet"
              onClick={() => void takeBack()}
            />
          )}
          <IconButton
            type="submit"
            name="Log set"
            Icon={Check}
            variant="routine"
            className="min-h-16 flex-1"
            // Not `disabled`: it stays focusable, so that it can be found and explained.
            aria-disabled={value === undefined}
          />
        </div>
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
            index <= current ? 'border-routine-line' : 'border-fill',
          )}
        />
      ))}
    </div>
  )
}
