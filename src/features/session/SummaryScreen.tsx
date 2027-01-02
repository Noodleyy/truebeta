import { Check, Pencil, Play, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import {
  startFromRoutine,
  useAdvice,
  useGoOnWith,
  usePlansById,
  type ShownAdvice,
} from '../../data/cycles.ts'
import { useExercises, type Exercise } from '../../data/exercises.ts'
import { useRoutinesById, type Routine } from '../../data/routines.ts'
import { useTimeOfVisit } from '../../data/useTimeOfVisit.ts'
import {
  deleteSession,
  isFilled,
  isKept,
  loggedSets,
  setSessionNote,
  setSessionStart,
  useSession,
  useSessions,
  type LoggedSet,
  type Session,
  type SessionExercise,
} from '../../data/sessions.ts'
import { rememberFinishedSession } from '../../data/install.ts'
import { AdviceCard } from '../../domain-ui/AdviceCard.tsx'
import { paths } from '../../domain-ui/routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { Button, IconButton } from '../../ui/Button.tsx'
import { IconLink } from '../../ui/IconLink.tsx'
import { ListLink } from '../../ui/ListLink.tsx'
import { Screen, Subheading, useBesideList } from '../../domain-ui/Screen.tsx'
import { TextArea } from '../../ui/TextArea.tsx'
import { TextField } from '../../ui/TextField.tsx'
import { useBusy } from '../../ui/useBusy.ts'
import { describeValues } from '../../domain-ui/measureTypes.ts'
import { useSave } from '../../ui/useSave.ts'
import { deletedState } from '../../domain-ui/useDeletedSession.ts'
import {
  describeAddedWeight,
  sessionName,
  sessionPlanLine,
  sessionRoutine,
  toDateTimeField,
} from '../../domain-ui/describeSession.ts'
import { describeRpe } from './describeRpe.ts'
import { FallingHolds } from './FallingHolds.tsx'
import { NextTime } from './NextTime.tsx'
import type { Finished, FromSummary } from './position.ts'
import './stickyActions.css'
import { Card } from '../../ui/Card.tsx'
import { rememberScreen } from '../../ui/screenHistory.ts'

export function SummaryScreen({ id }: { id: string }) {
  useBusy()
  const session = useSession(id)
  const exercises = useExercises()
  const routines = useRoutinesById()
  const plans = usePlansById()
  const now = useTimeOfVisit()
  const goOn = useGoOnWith(session, now)
  const sessions = useSessions()
  const advice = useAdvice()
  const finished = !!session && isKept(session)
  useEffect(() => {
    if (finished) rememberFinishedSession()
  }, [finished])
  // Its screen is on the way out: it must not send the athlete Home first.
  const [deleting, setDeleting] = useState(false)
  if (session === null) return deleting ? null : <Navigate to={paths.home()} replace />
  if (!session || !exercises || !routines || !plans || !sessions || !advice) return null
  // Also waited for, so that the buttons at the end do not grow as they are tapped.
  if (goOn === undefined) return null
  return (
    <Summary
      key={session.id}
      session={session}
      exercises={exercises}
      name={sessionName(session, routines)}
      plan={sessionPlanLine(session, plans)}
      sessions={sessions}
      routine={sessionRoutine(session, routines)}
      advice={advice.filter((each) => each.lastSessionId === session.id)}
      onDeleting={setDeleting}
      goOn={goOn}
    />
  )
}

/** Such as "5 · 5 · 4 reps" or "10 · 9 s". Each Set says what it counts. */
function describeSets(sets: LoggedSet[]) {
  return [...new Set(sets.map((set) => set.measureType))]
    .map((measureType) =>
      describeValues(
        sets.filter((set) => set.measureType === measureType).map((set) => set.value),
        measureType,
      ),
    )
    .join(', ')
}

/** Once: a reload, or the way back to the summary, does not count as finishing again. */
function useJustFinished(sessionId: string) {
  const navigate = useNavigate()
  const state = useLocation().state as Finished | null
  const [finished] = useState(state?.finished === true)
  useEffect(() => {
    if (finished) void navigate(paths.summary(sessionId), { replace: true })
  }, [finished, navigate, sessionId])
  return finished
}

/** What was logged, shown after the last Exercise and from History. */
function Summary({
  session,
  exercises,
  name,
  plan,
  sessions,
  routine,
  advice,
  onDeleting,
  goOn,
}: {
  session: Session
  exercises: Exercise[]
  name: string
  /** The Plan and week, if it has a Plan. */
  plan: string | undefined
  /** All of them, and its Routine: for what comes next time. */
  sessions: Session[]
  routine: Routine | undefined
  /** That of the Cycle whose last Session this is. */
  advice: ShownAdvice[]
  onDeleting: (deleting: boolean) => void
  /** The Routine to go on with today, or `null`. */
  goOn: Routine | null
}) {
  const navigate = useNavigate()
  const deletion = useSave()
  // The field keeps its own text: the stored one arrives a moment later, which moves the cursor.
  const [note, setNote] = useState(session.note)
  const [start, setStart] = useState(toDateTimeField(session.startedAt))
  const { error, saveEach } = useSave()
  const finished = useJustFinished(session.id)
  const going = useSave()
  const besideList = useBesideList()
  // Where the focus goes when the advice goes without leaving the summary.
  const actions = useRef<HTMLDivElement>(null)

  // Without a question first: History offers to undo it.
  const remove = () =>
    deletion.save(async () => {
      const stayed = rememberScreen()
      onDeleting(true)
      try {
        await deleteSession(session.id)
      } catch (failure) {
        onDeleting(false)
        throw failure
      }
      if (stayed())
        await navigate(paths.history(), {
          replace: true,
          state: deletedState({ id: session.id, name }),
        })
    })

  // Only right after finishing: from History it is not about what comes next today.
  const next = finished ? goOn : null
  const goOnTo = (routine: Routine) =>
    going.save(async () => {
      const stayed = rememberScreen()
      const started = await startFromRoutine(routine)
      if (stayed()) await navigate(paths.session(started.id))
    })

  const logged = session.exercises.filter(isFilled)
  const notLogged = session.exercises.filter((each) => !isFilled(each))
  const exerciseOf = (each: SessionExercise) =>
    exercises.find((known) => known.id === each.exerciseId)
  const fromSummary = (sessionExerciseId?: string): FromSummary =>
    sessionExerciseId === undefined
      ? { fromSummary: true }
      : { fromSummary: true, sessionExerciseId }

  /** Each row opens its Exercise, to correct it. */
  const list = (label: string, items: SessionExercise[]) => (
    <Card as="ul" aria-label={label} className="divide-y divide-edge">
      {items.map((each) => {
        const exercise = exerciseOf(each)
        const done = loggedSets(each)
        return (
          <li key={each.id}>
            <ListLink to={paths.session(session.id)} state={fromSummary(each.id)}>
              <span className="font-bold break-words">{exercise?.name}</span>
              {(done.length > 0 || each.rpe !== undefined) && (
                <span className="text-muted">
                  {[
                    // Without a logged Set the step and the weight say nothing that was done.
                    ...(done.length > 0
                      ? [
                          describeSets(done),
                          exercise?.ladder?.find((step) => step.id === each.step)?.name,
                          each.addedWeight !== undefined &&
                            `+${describeAddedWeight(each.addedWeight)}`,
                        ]
                      : []),
                    each.rpe !== undefined && describeRpe(each.rpe),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}
              {each.note !== undefined && (
                <span className="break-words whitespace-pre-wrap">{each.note}</span>
              )}
            </ListLink>
          </li>
        )
      })}
    </Card>
  )

  return (
    <Screen
      title={name}
      colour={routine?.colour}
      // One that holds nothing is discarded by leaving it: there is nothing to delete.
      action={
        isKept(session) && (
          <IconButton
            name="Delete session"
            Icon={Trash2}
            variant="danger"
            onClick={() => void remove()}
          />
        )
      }
    >
      {/* Close below the name that it belongs to. */}
      {plan && <p className="-mt-3 text-sm break-words text-muted">{plan}</p>}
      {finished && session.exercises.some((each) => loggedSets(each).length > 0) && (
        <FallingHolds />
      )}
      {deletion.error && <Alert>{deletion.error}</Alert>}
      {advice.map((each) => (
        <AdviceCard
          key={each.cycleId}
          advice={each}
          onAnswered={(_, started) => {
            // Home shows the Cycle that started.
            if (started) void navigate(paths.home())
            else actions.current?.querySelector<HTMLElement>('a:last-child')?.focus()
          }}
        />
      ))}
      <TextField
        label="Date and time"
        type="datetime-local"
        value={start}
        onChange={(event) => {
          const next = event.target.value
          setStart(next)
          // Empty while it is being typed: the stored start stays until it is whole again.
          const startedAt = new Date(next).getTime()
          // A year that is partly typed, such as 0202, is a date too.
          if (new Date(startedAt).getFullYear() >= 1970)
            void saveEach(() => setSessionStart(session.id, startedAt))
        }}
      />
      {logged.length > 0 && list('Logged', logged)}
      {notLogged.length > 0 && (
        <>
          <Subheading className="text-muted">Not logged</Subheading>
          {list('Not logged', notLogged)}
        </>
      )}
      {/* Only right after finishing: from History it is not about the next time. */}
      {finished && (
        <NextTime session={session} sessions={sessions} exercises={exercises} routine={routine} />
      )}
      <TextArea
        label="Note"
        value={note}
        onChange={(event) => {
          const next = event.target.value
          setNote(next)
          void saveEach(() => setSessionNote(session.id, next))
        }}
      />
      {error && <Alert>{error}</Alert>}
      {going.error && <Alert>{going.error}</Alert>}
      {/* Below 1024 px in view above the tab bar, however long the summary is. */}
      <div
        ref={actions}
        data-sticky-actions={next ? 'two-rows' : ''}
        // At the bottom also of a short one. The margin takes back the padding of the screen.
        className="sticky bottom-(--tab-bar-height) z-10 mt-auto -mb-4 flex flex-col gap-2 bg-surface py-2 lg:static lg:z-auto lg:mt-0 lg:mb-0 lg:bg-transparent lg:py-0"
      >
        {next && (
          <Button
            name={`Go on with ${next.name}`}
            Icon={Play}
            shape="wide"
            className="px-4 py-2"
            onClick={() => void goOnTo(next)}
          >
            <span className="min-w-0 break-words">Go on with {next.name}</span>
          </Button>
        )}
        <div className="flex justify-center gap-4">
          <IconLink
            to={paths.session(session.id)}
            state={fromSummary()}
            name="Edit session"
            Icon={Pencil}
            variant="secondary"
          />
          {!besideList && <IconLink to={paths.home()} name="Done" Icon={Check} variant="routine" />}
        </div>
      </div>
    </Screen>
  )
}
