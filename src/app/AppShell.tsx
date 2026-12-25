import { useEffect, useRef, useState } from 'react'
import { Outlet, useMatch } from 'react-router'
import { discardIfEmpty } from '../data/sessions.ts'
import { useIosFirstVisit } from '../data/install.ts'
import { paths } from '../domain-ui/routes.ts'
import { IosInstallScreen } from '../features/install/IosInstallScreen.tsx'
import { TabBar } from './TabBar.tsx'

/** One column, centred on wide screens, with the tabs at the bottom. */
export function AppShell() {
  useDiscardOnLeaving()
  const { asking, skip } = useIosFirstVisit()
  const ref = useRef<HTMLDivElement>(null)
  const [skippedNow, setSkippedNow] = useState(false)

  // The button that skipped is gone, so the focus moves to the screen that took its place.
  useEffect(() => {
    const heading = skippedNow ? ref.current?.querySelector('h1') : null
    if (!heading) return
    heading.tabIndex = -1
    heading.focus()
  }, [skippedNow])

  return (
    <div
      ref={ref}
      className="mx-auto flex min-h-dvh max-w-md flex-col bg-surface pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
    >
      {asking ? (
        <IosInstallScreen
          onSkip={() => {
            skip()
            setSkippedNow(true)
          }}
        />
      ) : (
        <>
          <Outlet />
          <TabBar />
        </>
      )}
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
