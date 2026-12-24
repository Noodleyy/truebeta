import { clsx } from 'clsx'
import { Check } from 'lucide-react'
import { useRoutinesById } from '../data/routines.ts'
import { useSessions } from '../data/sessions.ts'
import { sessionName, sessionRoutine } from './session/describeSession.ts'

const dayFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const letterFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'narrow' })

/** The days of the week that holds `today`, Monday first. */
function weekOf(today: Date) {
  const monday = today.getDate() - ((today.getDay() + 6) % 7)
  return Array.from(
    { length: 7 },
    (_, index) => new Date(today.getFullYear(), today.getMonth(), monday + index),
  )
}

/** The current week, with a check mark on the days that had a Session. */
export function WeekRow() {
  const sessions = useSessions()
  const routines = useRoutinesById()
  // Waited for, so that no day is first said to be without training.
  if (!sessions || !routines) return null
  const today = new Date()
  return (
    <ul aria-label="This week" className="flex justify-between">
      {weekOf(today).map((day) => {
        const date = day.toDateString()
        // The latest first, so the day takes the colour of the last Session on it.
        const session = sessions.find((each) => new Date(each.startedAt).toDateString() === date)
        const isToday = date === today.toDateString()
        return (
          <li
            key={date}
            aria-current={isToday ? 'date' : undefined}
            className={clsx(
              'flex flex-col items-center gap-1 text-sm',
              isToday ? 'font-bold' : 'text-muted',
            )}
          >
            <span className="sr-only">
              {dayFormat.format(day)},{' '}
              {session ? `trained, ${sessionName(session, routines)}` : 'not trained'}
            </span>
            <span aria-hidden>{letterFormat.format(day)}</span>
            <span
              aria-hidden
              data-routine-colour={session && sessionRoutine(session, routines)?.colour}
              className={clsx(
                'flex size-9 items-center justify-center rounded-hold',
                session ? 'routine-shape' : 'border-2 border-edge',
              )}
            >
              {session && <Check className="size-5" strokeWidth={3} />}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
