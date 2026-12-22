import { Plus } from 'lucide-react'
import { Link } from 'react-router'
import { useRoutines } from '../data/routines.ts'
import { paths } from '../routes.ts'
import { IconLink } from '../ui/IconLink.tsx'
import { Screen } from '../ui/Screen.tsx'

export function HomeScreen() {
  const routines = useRoutines()

  return (
    <Screen title="Home">
      {routines !== undefined && routines.length > 0 && (
        <ul aria-label="Routines" className="divide-y divide-edge rounded-2xl bg-card">
          {routines.map((routine) => (
            <li key={routine.id}>
              <Link
                to={paths.routine(routine.id)}
                className="flex min-h-14 items-center px-4 font-bold break-words -outline-offset-2"
              >
                {routine.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-center">
        <IconLink to={paths.newRoutine()} name="New routine" Icon={Plus} variant="secondary" />
      </div>
    </Screen>
  )
}
