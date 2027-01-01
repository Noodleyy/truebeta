import { usePlansById } from '../data/cycles.ts'
import { useRoutinesById } from '../data/routines.ts'
import { useSessions } from '../data/sessions.ts'
import { isSameDay, sessionName, sessionPlanName, sessionRoutine } from './describeSession.ts'

/** The Session that was started last, if that was today. */
export function useTodaysSession() {
  const latest = useSessions()?.[0]
  const routines = useRoutinesById()
  const plans = usePlansById()
  if (!latest || !routines || !plans || !isSameDay(latest.startedAt, new Date())) return undefined
  return {
    id: latest.id,
    name: sessionName(latest, routines),
    plan: sessionPlanName(latest, plans),
    colour: sessionRoutine(latest, routines)?.colour,
  }
}
