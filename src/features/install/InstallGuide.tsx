import { Sheet } from '../../ui/Sheet.tsx'
import { firefoxAndroidSteps, InstallSteps, IosInstallSteps } from './InstallSteps.tsx'

/** How to install, for a browser that cannot be asked to do it. */
export function InstallGuide({
  way,
  onClose,
}: {
  way: 'firefox-android' | 'ios'
  onClose: () => void
}) {
  return (
    <Sheet title="Install the app" onClose={onClose}>
      {way === 'ios' ? <IosInstallSteps /> : <InstallSteps steps={firefoxAndroidSteps} />}
    </Sheet>
  )
}
