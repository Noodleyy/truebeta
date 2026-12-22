import { Outlet } from 'react-router'
import { TabBar } from './TabBar.tsx'

/** One column, centred on wide screens, with the tabs at the bottom. */
export function AppShell() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-surface pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <Outlet />
      <TabBar />
    </div>
  )
}
