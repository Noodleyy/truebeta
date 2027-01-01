import type { Plan } from '../data/plans.ts'
import type { Routine } from '../data/routines.ts'
import type { Session } from '../data/sessions.ts'

/** The Routine it was started from, deleted or not. */
export const sessionRoutine = (session: Session, routines: Map<string, Routine>) =>
  session.routineId === null ? undefined : routines.get(session.routineId)

export const sessionName = (session: Session, routines: Map<string, Routine>) =>
  sessionRoutine(session, routines)?.name || 'Session'

/** The name of its Plan. Left out without one. */
export const sessionPlanName = (session: Session, plans: Map<string, Plan>) =>
  session.planId === undefined ? undefined : plans.get(session.planId)?.name

/** The Plan and the week it was in, such as "Front lever hypertrophy · Week 2". */
export function sessionPlanLine(session: Session, plans: Map<string, Plan>) {
  const name = sessionPlanName(session, plans)
  // Without a running Cycle it has no week.
  if (name === undefined || session.week === undefined) return name
  return `${name} · ${session.deload ? 'Deload week' : `Week ${session.week}`}`
}

/** Whether two moments fall on the same day, in local time. */
export const isSameDay = (a: number | Date, b: number | Date) =>
  new Date(a).toDateString() === new Date(b).toDateString()

export const describeAddedWeight = (kg: number) => `${kg} kg`

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export const sessionDate = (session: Pick<Session, 'startedAt'>) =>
  dateFormat.format(session.startedAt)

/** The start as a `datetime-local` field holds it: in local time, to the minute. */
export function toDateTimeField(time: number) {
  const local = new Date(time - new Date(time).getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}
