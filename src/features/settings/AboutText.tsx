import { CloudOff, Dumbbell, Lock, TriangleAlert } from 'lucide-react'
import { Card } from '../../ui/Card.tsx'
import { StatusLine } from '../../ui/StatusLine.tsx'

/** What the app is: the About screen, and on desktop the right column of Settings. */
export function AboutText() {
  return (
    <Card className="divide-y divide-edge">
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
    </Card>
  )
}
