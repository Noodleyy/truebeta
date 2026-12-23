import { useParams } from 'react-router'

/** The id in paths.session() and paths.summary(). */
export function useSessionId(): string {
  const { id } = useParams()
  if (id === undefined) throw new Error('This screen needs a route with a Session id')
  return id
}
