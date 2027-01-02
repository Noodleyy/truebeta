import { ChartLine, History, House, type LucideIcon } from 'lucide-react'
import { matchPath } from 'react-router'
import { paths } from '../domain-ui/routes.ts'

/** The places of the tab bar and of the top of the sidebar. */
export const sections: { to: string; name: string; Icon: LucideIcon }[] = [
  { to: paths.home(), name: 'Home', Icon: House },
  { to: paths.history(), name: 'History', Icon: History },
  { to: paths.progress(), name: 'Progress', Icon: ChartLine },
]

/** The item a screen belongs to, also one that was opened from its list. */
export function sectionOf(pathname: string) {
  const at = (pattern: string) => matchPath(pattern, pathname) !== null
  if (at(`${paths.history()}/*`) || at(paths.summary(':id'))) return paths.history()
  if (at(`${paths.progress()}/*`)) return paths.progress()
  if (at(`${paths.settings()}/*`)) return paths.settings()
  // A Routine, a Plan, logging and the pancake.
  return paths.home()
}
