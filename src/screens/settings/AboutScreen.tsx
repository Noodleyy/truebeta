import { CloudOff, Dumbbell, Lock, TriangleAlert } from 'lucide-react'
import { paths } from '../../routes.ts'
import { Screen } from '../../ui/Screen.tsx'
import { StatusLine } from '../../ui/StatusLine.tsx'

export function AboutScreen() {
  return (
    <Screen title="About this app" back={paths.settings()}>
      <div className="divide-y divide-edge rounded-2xl bg-card">
        <StatusLine Icon={Dumbbell}>
          A private tracker for climbing-related training: strength and flexibility.
        </StatusLine>
        <StatusLine Icon={Lock}>
          Everything stays on this device: no account, no server, no tracking.
        </StatusLine>
        <StatusLine Icon={CloudOff}>The app works without internet.</StatusLine>
        <StatusLine Icon={TriangleAlert}>
          If you clear the browser’s data or lose this device, your data is gone. So make a backup.
        </StatusLine>
      </div>
      <p className="text-center text-muted">Version {__APP_VERSION__}</p>
    </Screen>
  )
}
