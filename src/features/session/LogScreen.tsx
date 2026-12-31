import { Check, Eraser } from 'lucide-react'
import { clsx } from 'clsx'
import { useEffect, useId, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useExercises, type Exercise } from '../../data/exercises.ts'
import { restAfter, startedBy, takeRestTimerOf, useRestTimer } from '../../data/restTimer.ts'
import type { RoutineColour } from '../../data/routineLook.ts'
import { useRoutinesById } from '../../data/routines.ts'
import {
  addEmptySet,
  logSet,
  takeBackSet,
  useLastTimes,
  useSession,
  type Session,
} from '../../data/sessions.ts'
import { sessionName, sessionRoutine } from '../../domain-ui/describeSession.ts'
import { measureTypes } from '../../domain-ui/measureTypes.ts'
import { paths } from '../../domain-ui/routes.ts'
import { Screen } from '../../domain-ui/Screen.tsx'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { transitionWithin } from '../../ui/motion.ts'
import { useBusy } from '../../ui/useBusy.ts'
import { useDesktop, useShortPhone } from '../../ui/useDesktop.ts'
import { useSave } from '../../ui/useSave.ts'
import { ChooseFirst } from './ChooseFirst.tsx'
import { ExerciseExtras } from './ExerciseExtras.tsx'
import { useSessionExercises } from './SessionExercises.tsx'
import { LogShortcuts } from './LogShortcuts.tsx'
import { HoldTimer } from './HoldTimer.tsx'
import './logCheck.css'
import './logMotion.css'
import { PlannedDose } from './PlannedDose.tsx'
import { RestTimerRing } from './RestTimerRing.tsx'
import { finishedState, nextEmpty, type Position } from './position.ts'
import { isTakenBack, RemovedMessage, type Removed } from './RemovedMessage.tsx'
import { SessionProgress } from './SessionProgress.tsx'
import { SetList } from './SetList.tsx'
import { shortcutTarget } from './shortcutTarget.ts'
import { stepped, suggest } from './suggestion.ts'
import { useFromSummary } from './useFromSummary.ts'
import { useHoldTimer } from './useHoldTimer.ts'
import { useLogPosition } from './useLogPosition.ts'
import { useSessionId } from './useSessionId.ts'
import { DeloadLine } from '../../prototype136/bits.tsx'
import { usePrototype } from '../../prototype136/state.ts'
import { ValueEntry } from './ValueEntry.tsx'
import { Accepted, ButtonReason, CardHint, QuestionHint } from '../../prototype138/LogHint.tsx'
import { kgName } from '../../prototype138/rules.ts'
import { useHintRules, useHints } from '../../prototype138/state.ts'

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
  const inDeload = usePrototype().tags[session.id]?.deload
  const hints = useHints()
  const rules = useHintRules()
  const { position, setPosition, selectedSet, focusSetAt } = useLogPosition(session, from)
  // A changed number, until it is confirmed. It belongs to one place only.
  // With it, the time the Hold timer measured past its target, until it is used.
  const [draft, setDraft] = useState<{ place: string; text: string; measured?: number }>()
  const { error, save } = useSave()
  const undoButton = useRef<HTMLButtonElement>(null)
  // A Set was chosen by hand and is not on screen yet.
  const choosing = useRef(false)
  const formId = useId()
  const holdTimer = useHoldTimer()
  const { hold, logButton } = holdTimer
  const timer = useRestTimer()
  const desktop = useDesktop()
  const shortPhone = useShortPhone()
  // Shown in the Session whose Set started it.
  const rest = timer?.sessionId === session.id ? timer : undefined
  const resting = rest !== undefined
  // The dose and the button of the Hold timer make room, so that the check button stays in view.
  const makeRoom = resting || shortPhone
  // The button that took the Set back is gone: the way to undo it is next.
  useEffect(() => {
    if (isTakenBack(removed)) undoButton.current?.focus()
  }, [removed])
  // The Rest timer coming pushes down what has the focus, maybe behind the check button.
  useEffect(() => {
    const focused = document.activeElement
    if (desktop || !resting || focused?.closest('[data-log="check"]')) return
    // jsdom has no scrolling.
    focused?.scrollIntoView?.({ block: 'nearest' })
  }, [desktop, resting])
  const lastByExercise = useLastTimes(session)

  const exerciseIndex = session.exercises.findIndex(
    (each) => each.id === position.sessionExerciseId,
  )
  const current = session.exercises[exerciseIndex]!
  const exercise = exercises.find((each) => each.id === current.exerciseId)
  const prescription = session.prescriptions.find((each) => each.id === current.prescriptionId)
  // Waited for, so that a number is never confirmed before last time's is known.
  const last = lastByExercise?.get(current.id)
  const sessionExercises = useSessionExercises({
    session,
    exercises,
    currentId: current.id,
    desktop,
    logButton,
    undoButton,
    onPlace: setPosition,
    onRemoved,
    onSwapped: (sessionExerciseId) => {
      // Its place is no longer where the Set was.
      if (isTakenBack(removed) && removed.sessionExerciseId === sessionExerciseId)
        onRemoved(undefined)
    },
  })
  if (!exercise || !lastByExercise || !rules) return null

  const header = {
    title: exercise.name,
    back,
    colour,
    action: sessionExercises.action,
    aside: sessionExercises.aside,
  }
  // Just added. The header stays, so that focus can return to its button after a change.
  if (!last) return <Screen {...header} />

  const logged = current.sets[position.set]
  const measureType = logged?.measureType ?? exercise.measureType
  const label = measureTypes[measureType].label
  // PROTOTYPE: last time is that with the same range, the number that on the same step and weight.
  const entries = prescription && rules.entries(exercise.id, prescription.amount, session.startedAt)
  const uses = entries?.flatMap((each) => each.uses.map(({ done }) => done))
  const lastDone = entries?.[0]?.uses.at(-1)?.done
  const stepNow = current.step ?? exercise.ladder?.[0]?.id
  const weightNow = current.addedWeight ?? 0
  const alike = uses?.find((each) => each.step === stepNow && (each.addedWeight ?? 0) === weightNow)
  const { value: suggested } = suggest(
    entries ? (alike?.sets ?? []) : last.sets,
    position.set,
    measureType,
    prescription?.amount,
  )
  const { hint } = suggest(entries ? (lastDone?.sets ?? []) : last.sets, position.set, measureType)
  const lastOn = lastDone && [
    lastDone.step !== stepNow && exercise.ladder?.find((each) => each.id === lastDone.step)?.name,
    (lastDone.addedWeight ?? 0) !== weightNow && kgName(lastDone.addedWeight ?? 0),
  ]
  const untouched = current.sets.every((each) => each === null)
  const sameAsLast = lastDone?.step === stepNow && (lastDone?.addedWeight ?? 0) === weightNow
  const progress =
    prescription && untouched && sameAsLast && !inDeload && !hints.putOff[current.id]
      ? rules.hint(prescription, session.startedAt)
      : undefined
  const accepted = untouched && !sameAsLast ? hints.accepted[current.id] : undefined
  const way = hints.variant.log
  const hintProps = { sessionId: session.id, current, resting, tight: makeRoom }
  const asking = way === 'C' && progress !== undefined
  // Only a suggestion: it is not data until it is confirmed.
  const suggestion =
    logged?.value ?? (inDeload ? (prescription?.amount.min ?? suggested) : suggested)
  // Without one yet, the ladder was made after the Session started: it starts at the first step.
  const step = current.step ?? exercise.ladder?.[0]?.id
  const place = `${current.id}:${position.set}`
  const text = draft?.place === place ? draft.text : String(suggestion)
  const value = toValue(text)
  const measured = draft?.place === place ? draft.measured : undefined
  // Typing leaves the offer of the measured time where it is.
  const changeDraft = (next: string) =>
    setDraft({ place, text: next, ...(measured !== undefined && { measured }) })

  const startHold = () => {
    if (value === undefined) return
    // The number on screen stays as it is, also the offer beside it: cancelling changes nothing.
    changeDraft(text)
    holdTimer.start(place, value)
  }

  const stopHold = (held: number | undefined) => {
    if (!hold) return
    holdTimer.close(held !== undefined)
    if (held === undefined) return
    // Past the target, the walk to the phone does not count, unless the athlete says so.
    setDraft({
      place: hold.place,
      text: String(Math.min(held, hold.target)),
      ...(held > hold.target && { measured: held }),
    })
  }

  const confirm = async () => {
    // It would log the Set that is being left.
    if (value === undefined || choosing.current) return
    const set = { measureType, value }
    await save(async () => {
      // Assigned by index: a Set added a moment ago may not be in `current` yet.
      const sets = [...current.sets]
      sets[position.set] = set
      const after = session.exercises.map((each) =>
        each.id === current.id ? { ...each, sets } : each,
      )
      const next = nextEmpty(after, position)
      const store = async () => {
        // A correction changes the value only: what it was done on stays as it was.
        await logSet(session.id, current.id, position.set, set, logged ? undefined : step)
        setDraft(undefined)
        onRemoved(undefined)
        // A correction neither starts nor changes a rest. After the last Set there is none.
        if (!logged)
          restAfter(
            { sessionId: session.id, sessionExerciseId: current.id, set: position.set },
            next ? prescription?.rest : undefined,
          )
      }
      // The way to the summary is a change of screen, which is not for this screen to move.
      if (!next) {
        await store()
        await navigate(paths.summary(session.id), { state: finishedState(from) })
        return
      }
      await transitionWithin(moveNameTo(next), async () => {
        await store()
        setPosition(next)
      })
    })
  }

  /** A Set of this Exercise, or another Exercise, which comes in from its side. */
  const moveNameTo = ({ sessionExerciseId }: Position) => {
    const to = session.exercises.findIndex((each) => each.id === sessionExerciseId)
    if (to === exerciseIndex) return 'set'
    return to > exerciseIndex ? 'next-exercise' : 'previous-exercise'
  }

  /** Another Set of this Exercise, chosen by hand. */
  const chooseSet = (set: number) => {
    if (set === position.set) return
    const place = { sessionExerciseId: current.id, set }
    choosing.current = true
    void transitionWithin('set', () => {
      choosing.current = false
      setPosition(place)
    })
  }

  // Without a question first: the message offers to undo it.
  const takeBack = () =>
    save(async () => {
      if (!logged) return
      const store = async () => {
        await takeBackSet(session.id, current.id, position.set)
        setDraft(undefined)
        onRemoved({
          sessionExerciseId: current.id,
          name: exercise.name,
          index: position.set,
          set: logged,
          rest: takeRestTimerOf(session.id, current.id, position.set),
        })
      }
      // Only the Set that started the rest takes the ring along.
      const endsRest = startedBy(rest, session.id, current.id, position.set)
      await (endsRest ? transitionWithin('rest-end', store) : store())
    })

  const addSet = () =>
    save(async () => {
      await addEmptySet(session.id, current.id)
      setPosition({ sessionExerciseId: current.id, set: current.sets.length })
    })

  /** The previous or next Set, taking the focus along from a Set. */
  const stepSet = (by: number, fromSet: boolean) => {
    const set = position.set + by
    if (set < 0 || set >= current.sets.length) return
    if (fromSet) focusSetAt({ sessionExerciseId: current.id, set })
    chooseSet(set)
  }

  return (
    <Screen {...header}>
      {!asking && (
        <LogShortcuts
          onStep={(by) => changeDraft(stepped(value, suggestion, by))}
          onSet={stepSet}
          onLog={() => void confirm()}
        />
      )}
      <RemovedMessage
        sessionId={session.id}
        removed={removed}
        undoRef={undoButton}
        onUndone={(place) => {
          if (isTakenBack(removed)) focusSetAt(place)
          // A number typed into the emptied place must not replace what comes back.
          setDraft(undefined)
          onRemoved(undefined)
          setPosition(place)
        }}
      />
      <SessionProgress index={exerciseIndex} total={session.exercises.length} />
      {inDeload && (
        <div className="flex justify-center">
          <DeloadLine>Deload week: go lighter too</DeloadLine>
        </div>
      )}
      <PlannedDose
        prescription={prescription}
        exercise={exercise}
        lastTime={hint}
        lastRpe={last.rpe}
        lastOn={lastOn?.filter(Boolean).join(' · ')}
        measureType={measureType}
        compact={makeRoom}
      />
      <RestTimerRing timer={rest} onClose={() => logButton.current?.focus()} />
      {way === 'A' && progress && (
        <CardHint {...hintProps} hint={progress} checkButton={logButton} />
      )}
      {accepted && !makeRoom && <Accepted {...hintProps} hint={accepted} checkButton={logButton} />}
      {asking && progress && (
        <QuestionHint {...hintProps} hint={progress} checkButton={logButton} />
      )}
      {!asking && (
        <>
          {/* Outside the form: its sheets have forms of their own. */}
          <ExerciseExtras
            hint={way === 'B' ? progress : undefined}
            accepted={makeRoom ? accepted : undefined}
            sessionId={session.id}
            current={current}
            exercise={exercise}
            step={step}
            resting={resting}
            checkButton={logButton}
          />
          {way === 'B' && progress && !resting && <ButtonReason hint={progress} />}

          <form
            id={formId}
            // The empty box keeps the free height as it was with the check button inside.
            className="flex flex-1 flex-col items-center justify-between gap-4 after:-mt-4"
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              void confirm()
            }}
          >
            <ValueEntry
              label={label}
              text={text}
              value={value}
              suggestion={suggestion}
              onChange={changeDraft}
              compact={resting}
              holdBeside={makeRoom}
              holdButtonRef={holdTimer.startButton}
              holdTimer={
                measureType === 'seconds'
                  ? {
                      onStart: startHold,
                      measured,
                      onUseMeasured: () => {
                        setDraft({ place, text: String(measured) })
                        logButton.current?.focus()
                      },
                    }
                  : undefined
              }
            />
            {value === undefined && <Alert>Enter a whole number, at least 1.</Alert>}

            <SetList
              sessionExerciseId={current.id}
              sets={current.sets}
              selected={position.set}
              selectedRef={selectedSet}
              onSelect={chooseSet}
              onAdd={() => void addSet()}
            />

            {error && <Alert>{error}</Alert>}
          </form>
          {/* Outside the form: inside it, it could not stick above the start of the form. */}
          <div
            data-log="check"
            // The margins take back the padding, which keeps what scrolls under it apart.
            className="sticky bottom-(--tab-bar-height) z-10 -my-2 flex items-center gap-2 bg-surface py-2 lg:static lg:z-auto lg:my-0 lg:bg-transparent lg:py-0"
          >
            {logged && (
              <IconButton
                name={`Take back set ${position.set + 1}`}
                Icon={Eraser}
                variant="quiet"
                onClick={() => void takeBack()}
              />
            )}
            {/* Alone in its box, so that its shape stays when the button beside it comes and goes. */}
            <div className="flex flex-1">
              <IconButton
                ref={logButton}
                {...shortcutTarget('log')}
                type="submit"
                form={formId}
                name="Log set"
                Icon={Check}
                variant="routine"
                shape="wide"
                className={clsx('flex-1', !resting && 'min-h-16')}
                // Not `disabled`: it stays focusable, so that it can be found and explained.
                aria-disabled={value === undefined}
              />
            </div>
          </div>
        </>
      )}
      {hold && <HoldTimer startedAt={hold.startedAt} target={hold.target} onStop={stopHold} />}
    </Screen>
  )
}
