import { useLocation, useNavigate } from 'react-router'
import { bringBack, type Kind, type PutAway } from '../data/archive.ts'

/** Such as "Pull day archived". */
export const describePutAway = (putAway: PutAway | undefined) =>
  putAway && `${putAway.name} ${putAway.how}`

/** For the navigation to the screen that says it. */
export const putAwayState = (putAway: PutAway) => ({ putAway })

/**
 * What the screen before this one put away. It travels with the navigation, so that the message
 * stays until the athlete moves on.
 */
export function usePutAway() {
  const location = useLocation()
  const navigate = useNavigate()
  const putAway = (location.state as Partial<ReturnType<typeof putAwayState>> | null)?.putAway

  /** Also undoes a deletion. The message goes with it, as it no longer holds. */
  const restore = async (kind: Kind, id: string) => {
    await bringBack(kind, id)
    if (putAway?.id === id) await navigate(location.pathname, { replace: true, state: null })
  }

  return { putAway, restore }
}
