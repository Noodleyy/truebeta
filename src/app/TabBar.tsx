import { clsx } from 'clsx'
import { NavLink } from 'react-router'
import { notePress } from '../ui/screenHistory.ts'
import { Tooltipped } from '../ui/Tooltipped.tsx'
import { sections } from './sections.ts'

export function TabBar() {
  return (
    <nav
      aria-label="Main"
      // It stands still while screens move (screenTransitions.css).
      data-tab-bar
      // A pressed tab keeps its old size in an unseen area that reaches past the screen. `clip`, as
      // `hidden` would make this a scroll container.
      className="sticky bottom-0 overflow-clip border-t border-edge bg-card pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="flex">
        {sections.map(({ to, name, Icon }) => (
          <li key={to} className="flex-1">
            <Tooltipped text={name}>
              <NavLink
                to={to}
                aria-label={name}
                onClick={(event) => notePress('tab', event)}
                className="flex min-h-14 flex-col items-center justify-center gap-1 text-muted -outline-offset-2 aria-[current=page]:text-accent"
              >
                {({ isActive }) => (
                  <>
                    <Icon aria-hidden className="size-6" />
                    {/* The active tab has a bar under its icon, so colour is not the only mark. It is
                      a border, not a background, so it survives forced colours. */}
                    <span
                      aria-hidden
                      data-tab-mark
                      className={clsx(
                        'w-8 rounded-full border-t-4 border-accent',
                        !isActive && 'invisible',
                      )}
                    />
                  </>
                )}
              </NavLink>
            </Tooltipped>
          </li>
        ))}
      </ul>
    </nav>
  )
}
