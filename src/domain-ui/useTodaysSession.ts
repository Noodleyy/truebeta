import { useRoutinesById } from '../data/routines.ts'
import { useSessions } from '../data/sessions.ts'
import { isSameDay, sessionName, sessionRoutine } from './describeSession.ts'

/** The Session that was started last, if that was today. */
export function useTodaysSession() {
  const latest = useSessions()?.[0]
  const routines = useRoutinesById()
  if (!latest || !routines || !isSameDay(latest.startedAt, new Date())) return undefined
  return {
    id: latest.id,
    routineId: latest.routineId,
    name: sessionName(latest, routines),
    colour: sessionRoutine(latest, routines)?.colour,
  }
}
