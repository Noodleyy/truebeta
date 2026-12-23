import { useLocation, useNavigate } from 'react-router'
import { bringBack, type Kind, type PutAway } from '../data/archive.ts'

/**
 * What the screen before this one put away. It travels with the navigation, so that the message
 * stays until the athlete moves on.
 */
export function usePutAway() {
  const location = useLocation()
  const navigate = useNavigate()
  const putAway = (location.state as { putAway?: PutAway } | null)?.putAway

  /** Also undoes a deletion. The message goes with it, as it no longer holds. */
  const restore = async (kind: Kind, id: string) => {
    await bringBack(kind, id)
    if (putAway?.id === id) await navigate(location.pathname, { replace: true, state: null })
  }

  return { putAway, restore }
}
