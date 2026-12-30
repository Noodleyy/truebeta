import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '../../ui/Button.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { CopyLink } from './CopyLink.tsx'

/**
 * On an iPhone or iPad whose athlete has not chosen to go without installing: what "Add to my
 * routines" asks first (docs/first-run-install-update.md).
 */
export function InstallSheet({
  steps,
  onAdd,
  onClose,
}: {
  /** How to install, and why. */
  steps: ReactNode
  onAdd: () => void
  onClose: () => void
}) {
  return (
    <Sheet title="Install the app" onClose={onClose}>
      <CopyLink />
      {steps}
      <p>In the installed app, tap “New routine”, then “Paste a shared routine”.</p>
      <Button
        name="Add without installing"
        Icon={Plus}
        variant="quiet"
        className="self-center px-4 text-sm"
        onClick={onAdd}
      >
        Add without installing
      </Button>
    </Sheet>
  )
}
