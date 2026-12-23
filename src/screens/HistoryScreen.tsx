import { useRoutineNames } from '../data/routines.ts'
import { useSessions } from '../data/sessions.ts'
import { paths } from '../routes.ts'
import { ListLink } from '../ui/ListLink.tsx'
import { Screen } from '../ui/Screen.tsx'
import { sessionDate, sessionName } from './session/describeSession.ts'

export function HistoryScreen() {
  const sessions = useSessions()
  const routineNames = useRoutineNames()

  return (
    <Screen title="History">
      {sessions !== undefined && sessions.length > 0 && routineNames && (
        <ul aria-label="Sessions" className="divide-y divide-edge rounded-2xl bg-card">
          {sessions.map((session) => (
            <li key={session.id}>
              <ListLink to={paths.summary(session.id)}>
                <span className="font-bold break-words">{sessionName(session, routineNames)}</span>
                <span className="text-muted">{sessionDate(session)}</span>
              </ListLink>
            </li>
          ))}
        </ul>
      )}
    </Screen>
  )
}
