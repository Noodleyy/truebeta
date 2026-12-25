import { ArrowRight } from 'lucide-react'
import { Button } from '../../ui/Button.tsx'
import { Screen } from '../../domain-ui/Screen.tsx'
import { useApplyUpdate } from '../../ui/useApplyUpdate.ts'
import { IosInstallSteps } from './InstallSteps.tsx'

export function IosInstallScreen({ onSkip }: { onSkip: () => void }) {
  // Nothing is being done here, so a new version may take over, as on Home.
  useApplyUpdate()
  return (
    <Screen title="Install the app">
      <IosInstallSteps />
      <Button
        name="Continue without installing"
        Icon={ArrowRight}
        variant="quiet"
        className="self-center px-4 text-sm"
        onClick={onSkip}
      >
        Continue without installing
      </Button>
    </Screen>
  )
}
