import { Check } from 'lucide-react'
import { useState } from 'react'
import { Navigate } from 'react-router'
import { useExercises, type Exercise } from '../../data/exercises.ts'
import { useRoutinesById } from '../../data/routines.ts'
import {
  isFilled,
  loggedSets,
  setSessionNote,
  useSession,
  type LoggedSet,
  type Session,
} from '../../data/sessions.ts'
import type { RoutineColour } from '../../data/routineLook.ts'
import { paths } from '../../routes.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconLink } from '../../ui/IconLink.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { TextArea } from '../../ui/TextArea.tsx'
import { useBusy } from '../../update/useBusy.ts'
import { describeValues } from '../routine/measureTypes.ts'
import { useSave } from '../useSave.ts'
import { describeAddedWeight, sessionDate, sessionName, sessionRoutine } from './describeSession.ts'
import { useSessionId } from './useSessionId.ts'

export function SummaryScreen() {
  useBusy()
  const session = useSession(useSessionId())
  const exercises = useExercises()
  const routines = useRoutinesById()
  if (session === null) return <Navigate to={paths.home()} replace />
  if (!session || !exercises || !routines) return null
  return (
    <Summary
      key={session.id}
      session={session}
      exercises={exercises}
      name={sessionName(session, routines)}
      colour={sessionRoutine(session, routines)?.colour}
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

/** What was logged, shown after the last Exercise and from History. */
function Summary({
  session,
  exercises,
  name,
  colour,
}: {
  session: Session
  exercises: Exercise[]
  name: string
  colour: RoutineColour | undefined
}) {
  // The field keeps its own text: the stored one arrives a moment later, which moves the cursor.
  const [note, setNote] = useState(session.note)
  const { error, saveEach } = useSave()

  const logged = session.exercises
    .filter(isFilled)
    .map((each) => ({ ...each, done: loggedSets(each) }))

  return (
    <Screen title={name} colour={colour}>
      <p className="text-muted">{sessionDate(session)}</p>
      {logged.length > 0 && (
        <ul aria-label="Logged" className="divide-y divide-edge rounded-2xl bg-card">
          {logged.map((each) => {
            const exercise = exercises.find((known) => known.id === each.exerciseId)
            return (
              <li key={each.id} className="flex flex-col px-4 py-2">
                <span className="font-bold break-words">{exercise?.name}</span>
                {each.done.length > 0 && (
                  <span className="text-muted">
                    {[
                      describeSets(each.done),
                      exercise?.ladder?.find((step) => step.id === each.step)?.name,
                      each.addedWeight !== undefined && `+${describeAddedWeight(each.addedWeight)}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                )}
                {each.note !== undefined && (
                  <span className="break-words whitespace-pre-wrap">{each.note}</span>
                )}
              </li>
            )
          })}
        </ul>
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
      <IconLink to={paths.home()} name="Done" Icon={Check} variant="routine" />
    </Screen>
  )
}
