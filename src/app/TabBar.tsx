import { clsx } from 'clsx'
import { NavLink } from 'react-router'
import { Tooltipped } from '../ui/Tooltipped.tsx'
import { sections } from './sections.ts'

export function TabBar() {
  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 border-t border-edge bg-card pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="flex">
        {sections.map(({ to, name, Icon }) => (
          <li key={to} className="flex-1">
            <Tooltipped text={name}>
              <NavLink
                to={to}
                aria-label={name}
                className="flex min-h-14 flex-col items-center justify-center gap-1 text-muted -outline-offset-2 aria-[current=page]:text-accent"
              >
                {({ isActive }) => (
                  <>
                    <Icon aria-hidden className="size-6" />
                    {/* The active tab has a bar under its icon, so colour is not the only mark. It is
                      a border, not a background, so it survives forced colours. */}
                    <span
                      aria-hidden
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
