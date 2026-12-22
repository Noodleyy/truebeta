import { useParams } from 'react-router'

/** The id in paths.routine(). */
export function useRoutineId(): string {
  const { id } = useParams()
  if (id === undefined) throw new Error('This screen needs a route with a Routine id')
  return id
}
