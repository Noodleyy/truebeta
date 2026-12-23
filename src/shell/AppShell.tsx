import { useEffect, useRef } from 'react'
import { Outlet, useMatch } from 'react-router'
import { discardIfEmpty } from '../data/sessions.ts'
import { paths } from '../routes.ts'
import { TabBar } from './TabBar.tsx'

/** One column, centred on wide screens, with the tabs at the bottom. */
export function AppShell() {
  useDiscardOnLeaving()
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-surface pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <Outlet />
      <TabBar />
    </div>
  )
}

/** Leaving a Session's screens discards it when it holds nothing. */
function useDiscardOnLeaving() {
  const sessionId = useMatch(`${paths.session(':id')}/*` as '/sessions/:id/*')?.params.id
  const previous = useRef(sessionId)

  useEffect(() => {
    const left = previous.current
    previous.current = sessionId
    // A failure leaves a Session that no list shows, so there is nothing to tell the athlete.
    if (left !== undefined && left !== sessionId) discardIfEmpty(left).catch(() => {})
  }, [sessionId])
}
