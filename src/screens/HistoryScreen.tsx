import { useRoutinesById } from '../data/routines.ts'
import { useSessions } from '../data/sessions.ts'
import { paths } from '../routes.ts'
import { ListLink } from '../ui/ListLink.tsx'
import { RoutineBadge } from '../ui/RoutineBadge.tsx'
import { Screen } from '../ui/Screen.tsx'
import { sessionDate, sessionName, sessionRoutine } from './session/describeSession.ts'

export function HistoryScreen() {
  const sessions = useSessions()
  const routines = useRoutinesById()

  return (
    <Screen title="History">
      {sessions !== undefined && sessions.length > 0 && routines && (
        <ul aria-label="Sessions" className="divide-y divide-edge rounded-2xl bg-card">
          {sessions.map((session) => {
            const routine = sessionRoutine(session, routines)
            return (
              <li key={session.id}>
                <ListLink to={paths.summary(session.id)} row>
                  <RoutineBadge icon={routine?.icon} colour={routine?.colour} />
                  <span className="flex min-w-0 flex-col">
                    <span className="font-bold break-words">{sessionName(session, routines)}</span>
                    <span className="text-muted">{sessionDate(session)}</span>
                  </span>
                </ListLink>
              </li>
            )
          })}
        </ul>
      )}
    </Screen>
  )
}
