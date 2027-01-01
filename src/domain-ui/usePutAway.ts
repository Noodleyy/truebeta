import { useLocation, useNavigate } from 'react-router'
import { bringBack, type Kind, type PutAway } from '../data/archive.ts'
import {
  bringBackPlan,
  deletePlan,
  undoPlanPutAway,
  type PlanPutAway,
} from '../data/planArchive.ts'

type AnyPutAway = PutAway | PlanPutAway

/** Such as "Pull day archived". */
export const describePutAway = (putAway: AnyPutAway | undefined) =>
  putAway && `${putAway.name} ${putAway.how}`

/** For the navigation to the screen that says it. */
export const putAwayState = (putAway: AnyPutAway) => ({ putAway })

/**
 * What the screen before this one put away. It travels with the navigation, so that the message
 * stays until the athlete moves on.
 */
export function usePutAway() {
  const location = useLocation()
  const navigate = useNavigate()
  const putAway = (location.state as Partial<ReturnType<typeof putAwayState>> | null)?.putAway

  const say = (state: ReturnType<typeof putAwayState> | null) =>
    navigate(location.pathname, { replace: true, state })

  /** The message goes with what it was about, as it no longer holds. */
  const forget = async (id: string) => {
    if (putAway?.id === id) await say(null)
  }

  /** Also undoes a deletion. */
  const restore = async (kind: Kind, id: string) => {
    await bringBack(kind, id)
    await forget(id)
  }

  const restorePlan = async (id: string) => {
    await bringBackPlan(id)
    await forget(id)
  }

  /** Of an Archived Plan, which this screen then says. */
  const removePlan = async (id: string) => {
    await say(putAwayState(await deletePlan(id)))
  }

  /** What the message says. */
  const undo = async () => {
    if (!putAway) return
    if (putAway.kind !== 'plan') return restore(putAway.kind, putAway.id)
    await undoPlanPutAway(putAway)
    await forget(putAway.id)
  }

  return { putAway, restore, restorePlan, removePlan, undo }
}
