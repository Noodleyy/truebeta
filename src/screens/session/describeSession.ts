import type { Session } from '../../data/sessions.ts'

export const sessionName = (session: Session, routineNames: Map<string, string>) =>
  (session.routineId !== null && routineNames.get(session.routineId)) || 'Session'

export const describeAddedWeight = (kg: number) => `${kg} kg`

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export const sessionDate = (session: Pick<Session, 'startedAt'>) =>
  dateFormat.format(session.startedAt)
