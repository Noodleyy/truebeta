import { clsx } from 'clsx'
import { ChartLine, History, House, type LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router'
import { paths } from '../routes.ts'

const tabs: { to: string; name: string; Icon: LucideIcon }[] = [
  { to: paths.home(), name: 'Home', Icon: House },
  { to: paths.history(), name: 'History', Icon: History },
  { to: paths.progress(), name: 'Progress', Icon: ChartLine },
]

export function TabBar() {
  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 border-t border-edge bg-card pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="flex">
        {tabs.map(({ to, name, Icon }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              aria-label={name}
              className="flex min-h-14 flex-col items-center justify-center gap-1 text-muted -outline-offset-2 aria-[current=page]:text-accent"
            >
              {({ isActive }) => (
                <>
                  <Icon aria-hidden className="size-6" />
                  {/* The active tab has a bar under its icon, so colour is not the only mark. */}
                  <span
                    aria-hidden
                    data-testid={isActive ? 'active-tab-mark' : undefined}
                    className={clsx('h-1 w-8 rounded-full', isActive && 'bg-accent')}
                  />
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
