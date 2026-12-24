import { CirclePlay, Play, Plus, Settings, StepForward } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useRoutines, useRoutinesById, type Routine } from '../data/routines.ts'
import { startEmptySession, startSession, useSessions, type Session } from '../data/sessions.ts'
import { paths } from '../routes.ts'
import { Alert } from '../ui/Alert.tsx'
import { IconButton } from '../ui/Button.tsx'
import { IconLink } from '../ui/IconLink.tsx'
import { ListLink } from '../ui/ListLink.tsx'
import { RoutineBadge } from '../ui/RoutineBadge.tsx'
import { Screen } from '../ui/Screen.tsx'
import { useApplyUpdate } from '../update/useApplyUpdate.ts'
import { ArchivedGroup } from './ArchivedGroup.tsx'
import { PutAwayMessage } from './PutAwayMessage.tsx'
import { sessionName, sessionRoutine } from './session/describeSession.ts'
import { useSave } from './useSave.ts'

export function HomeScreen() {
  const navigate = useNavigate()
  const routines = useRoutines()
  const current = routines?.filter((routine) => !routine.archived) ?? []
  const archived = routines?.filter((routine) => routine.archived) ?? []
  const { error, save } = useSave()
  useApplyUpdate()

  const open = (started: () => Promise<Session>) =>
    save(async () => {
      const session = await started()
      await navigate(paths.session(session.id))
    })

  const start = (routine: Routine) => open(() => startSession(routine))

  return (
    <Screen
      title="Home"
      action={<IconLink to={paths.settings()} name="Settings" Icon={Settings} />}
    >
      <PutAwayMessage />
      <Continue />
      {error && <Alert>{error}</Alert>}
      {current.length > 0 && (
        <ul aria-label="Routines" className="divide-y divide-edge rounded-2xl bg-card">
          {current.map((routine) => (
            <li
              key={routine.id}
              data-routine-colour={routine.colour}
              className="flex items-center gap-2 pr-2"
            >
              <ListLink to={paths.routine(routine.id)} row className="min-w-0 flex-1 font-bold">
                <RoutineBadge icon={routine.icon} colour={routine.colour} />
                <span className="min-w-0 break-words">{routine.name}</span>
              </ListLink>
              <IconButton
                name={`Start ${routine.name}`}
                Icon={Play}
                variant="routine"
                onClick={() => void start(routine)}
              />
            </li>
          ))}
        </ul>
      )}
      <ArchivedGroup kind="routine" items={archived} />
      <div className="flex justify-center gap-4">
        <IconLink to={paths.newRoutine()} name="New routine" Icon={Plus} variant="secondary" />
        <IconButton
          name="Start empty session"
          Icon={CirclePlay}
          variant="primary"
          onClick={() => void open(startEmptySession)}
        />
      </div>
    </Screen>
  )
}

/** Back to the Session that was started last, if that was today. */
function Continue() {
  const latest = useSessions()?.[0]
  const routines = useRoutinesById()
  if (!latest || !routines || !isToday(latest.startedAt)) return null
  return (
    <div
      data-routine-colour={sessionRoutine(latest, routines)?.colour}
      className="flex items-center justify-between gap-2 rounded-2xl bg-card p-2 pl-4"
    >
      <span className="font-bold break-words">{sessionName(latest, routines)}</span>
      <IconLink
        to={paths.session(latest.id)}
        name="Continue"
        Icon={StepForward}
        variant="routine"
      />
    </div>
  )
}

const isToday = (time: number) => new Date(time).toDateString() === new Date().toDateString()
