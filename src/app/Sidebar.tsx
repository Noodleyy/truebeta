import { Settings, StepForward, type LucideIcon } from 'lucide-react'
import { Link, matchPath, useLocation } from 'react-router'
import { useRestClock, useRestTimer } from '../data/restTimer.ts'
import { clock } from '../ui/clock.ts'
import { paths } from '../domain-ui/routes.ts'
import { useTodaysSession } from '../domain-ui/useTodaysSession.ts'
import { sections } from './sections.ts'
import { SkipLink } from './SkipLink.tsx'

/** The navigation from 1024 px. It stays in view while the page scrolls. */
export function Sidebar() {
  const { pathname } = useLocation()
  const current = sectionOf(pathname)
  const item = (to: string, name: string, Icon: LucideIcon) => (
    <Link
      to={to}
      aria-current={current === to ? 'page' : undefined}
      // Forced colours drop the fill, so the current one is underlined there.
      className="flex min-h-12 items-center gap-3 rounded-hold-wide px-3 font-bold text-muted aria-[current=page]:bg-accent aria-[current=page]:text-on-accent forced-colors:aria-[current=page]:underline"
    >
      <Icon aria-hidden className="size-6 shrink-0" />
      {name}
    </Link>
  )

  return (
    <nav
      aria-label="Main"
      className="sticky top-5 flex h-[calc(100dvh-2.5rem)] w-56 shrink-0 flex-col gap-1 overflow-y-auto rounded-hold-panel bg-card p-3"
    >
      {/* Inside a landmark, and still the first thing that Tab reaches. */}
      <SkipLink />
      <p className="flex items-center gap-3 px-2 pt-2 pb-4 text-xl font-extrabold">
        <img src="/icon.svg" alt="" className="size-9 rounded-hold" />
        TrueBeta
      </p>
      <ul className="flex flex-col gap-1">
        {sections.map(({ to, name, Icon }) => (
          <li key={to}>{item(to, name, Icon)}</li>
        ))}
      </ul>
      <ul className="mt-auto flex flex-col gap-3 pt-3">
        <li>{item(paths.settings(), 'Settings', Settings)}</li>
        <SessionCard />
      </ul>
    </nav>
  )
}

/** The item a screen belongs to, also one that was opened from its list. */
function sectionOf(pathname: string) {
  const at = (pattern: string) => matchPath(pattern, pathname) !== null
  if (at(`${paths.history()}/*`) || at(paths.summary(':id'))) return paths.history()
  if (at(`${paths.progress()}/*`)) return paths.progress()
  if (at(`${paths.settings()}/*`)) return paths.settings()
  // A Routine and logging.
  return paths.home()
}

/** Today's Session, from every screen, with the rest that runs in it. */
function SessionCard() {
  const session = useTodaysSession()
  const timer = useRestTimer()
  // Its own component, because it follows the clock.
  const view = useRestClock(timer)
  if (!session) return null
  const rest = timer?.sessionId === session.id && view?.phase !== 'done' ? view : undefined
  return (
    <li>
      <Link
        to={paths.session(session.id)}
        data-routine-colour={session.colour}
        className="flex items-center gap-2 rounded-hold-wide routine-shape px-4 py-3"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold break-words">{session.name}</span>
          <span className="text-sm">
            {rest
              ? `Rest ${clock(rest.left)}${rest.phase === 'ready' ? ' · You can go' : ''}`
              : 'Continue'}
          </span>
        </span>
        <StepForward aria-hidden className="size-6 shrink-0" />
      </Link>
    </li>
  )
}
