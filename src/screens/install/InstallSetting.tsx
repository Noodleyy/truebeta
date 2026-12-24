import { MonitorDown } from 'lucide-react'
import { Button } from '../../ui/Button.tsx'
import { Answer } from './Answer.tsx'
import { InstallGuide } from './InstallGuide.tsx'
import { useInstallAction } from './useInstallAction.ts'

/** Installing in Settings: there whatever was done with the card on Home. */
export function InstallSetting() {
  const { way, answer, install, guideOpen, closeGuide } = useInstallAction()

  if (answer) return <Answer>{answer}</Answer>
  if (!way) return null

  return (
    <div className="flex p-4">
      <Button name="Install app" Icon={MonitorDown} className="px-4" onClick={install}>
        Install app
      </Button>
      {guideOpen && way !== 'prompt' && <InstallGuide way={way} onClose={closeGuide} />}
    </div>
  )
}
