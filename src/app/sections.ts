import { ChartLine, History, House, type LucideIcon } from 'lucide-react'
import { paths } from '../domain-ui/routes.ts'

/** The places of the tab bar and of the top of the sidebar. */
export const sections: { to: string; name: string; Icon: LucideIcon }[] = [
  { to: paths.home(), name: 'Home', Icon: House },
  { to: paths.history(), name: 'History', Icon: History },
  { to: paths.progress(), name: 'Progress', Icon: ChartLine },
]
