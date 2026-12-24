import { ArrowRight } from 'lucide-react'
import { Button } from '../../ui/Button.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { IosInstallSteps } from './InstallSteps.tsx'

export function IosInstallScreen({ onSkip }: { onSkip: () => void }) {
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
