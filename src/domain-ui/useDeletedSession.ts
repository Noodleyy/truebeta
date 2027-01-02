import { useLocation, useNavigate } from 'react-router'
import { restoreSession } from '../data/archive.ts'
import { rememberScreen } from '../ui/screenHistory.ts'

interface Deleted {
  id: string
  name: string
}

/** For the navigation to the screen that says it. */
export const deletedState = (deleted: Deleted) => ({ deleted })

/**
 * The Session that the screen before this one deleted. It travels with the navigation, so that the
 * message stays until the athlete moves on.
 */
export function useDeletedSession() {
  const location = useLocation()
  const navigate = useNavigate()
  const deleted = (location.state as Partial<ReturnType<typeof deletedState>> | null)?.deleted

  const restore = async (id: string) => {
    const stayed = rememberScreen()
    await restoreSession(id)
    if (stayed()) await navigate(location.pathname, { replace: true, state: null })
  }

  return { deleted, restore }
}
