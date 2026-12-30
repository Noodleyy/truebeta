import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useMatch } from 'react-router'
import { discardIfEmpty } from '../data/sessions.ts'
import { useIosFirstVisit } from '../data/install.ts'
import { paths } from '../domain-ui/routes.ts'
import { IosInstallScreen } from '../features/install/IosInstallScreen.tsx'
import { scrollShownScreen } from './scrollPositions.ts'
import { Sidebar } from './Sidebar.tsx'
import { TabBar } from './TabBar.tsx'
import { useDesktop } from '../ui/useDesktop.ts'
import { clsx } from 'clsx'
import { PrototypeBar } from '../prototype93/PrototypeBar.tsx'
import { usePrototype } from '../prototype93/state.ts'

/**
 * One centred column with the tabs at the bottom. From 1024 px a sidebar and a wide surface in one
 * centred block.
 */
export function AppShell() {
  useDiscardOnLeaving()
  const { pathname } = useLocation()
  // Before the focus moves, and before the new screen is pictured.
  useLayoutEffect(scrollShownScreen, [pathname])
  const { asking: firstVisit, skip } = useIosFirstVisit()
  const asking = firstVisit && pathname !== '/shared'
  const bare = usePrototype().receive === 'C' && pathname === '/shared'
  const desktop = useDesktop()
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
    <>
      {import.meta.env.MODE !== 'test' && <PrototypeBar />}
      <div
        ref={ref}
        // The install screen of a first visit stays the phone column at any width.
        data-frame={asking ? undefined : true}
        className={clsx(
          'mx-auto flex min-h-dvh max-w-md flex-col bg-surface pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]',
          !asking && 'lg:max-w-[82rem] lg:flex-row lg:gap-5 lg:bg-transparent lg:p-5',
        )}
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
            {/* Each keeps its place, so that crossing 1024 px leaves the screen mounted. */}
            {desktop && !bare && <Sidebar />}
            <Outlet />
            {!desktop && !bare && <TabBar />}
          </>
        )}
      </div>
    </>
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
