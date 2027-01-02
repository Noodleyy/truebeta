import { useLocation, useNavigate } from 'react-router'
import { bringBack, type Kind, type PutAway } from '../data/archive.ts'
import {
  bringBackPlan,
  deletePlan,
  undoPlanPutAway,
  type PlanPutAway,
} from '../data/planArchive.ts'
import { rememberScreen } from '../ui/screenHistory.ts'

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

  /** Only to the screen that asked: `stayed` is from before its write. */
  const say = async (stayed: () => boolean, state: ReturnType<typeof putAwayState> | null) => {
    if (stayed()) await navigate(location.pathname, { replace: true, state })
  }

  /** The message goes with what it was about, as it no longer holds. */
  const forget = async (stayed: () => boolean, id: string) => {
    if (putAway?.id === id) await say(stayed, null)
  }

  /** Also undoes a deletion. */
  const restore = async (kind: Kind, id: string) => {
    const stayed = rememberScreen()
    await bringBack(kind, id)
    await forget(stayed, id)
  }

  const restorePlan = async (id: string) => {
    const stayed = rememberScreen()
    await bringBackPlan(id)
    await forget(stayed, id)
  }

  /** Of an Archived Plan, which this screen then says. */
  const removePlan = async (id: string) => {
    const stayed = rememberScreen()
    await say(stayed, putAwayState(await deletePlan(id)))
  }

  /** What the message says. */
  const undo = async () => {
    if (!putAway) return
    if (putAway.kind !== 'plan') return restore(putAway.kind, putAway.id)
    const stayed = rememberScreen()
    await undoPlanPutAway(putAway)
    await forget(stayed, putAway.id)
  }

  return { putAway, restore, restorePlan, removePlan, undo }
}
