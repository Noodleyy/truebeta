import { MonitorDown } from 'lucide-react'
import { Button } from '../../ui/Button.tsx'
import { Answer } from '../../ui/Answer.tsx'
import { useInstallAction } from './useInstallAction.tsx'

/** Installing in Settings: there whatever was done with the card on Home. */
export function InstallSetting() {
  const { way, answer, install, guide } = useInstallAction()

  if (answer) return <Answer>{answer}</Answer>
  if (!way) return null

  return (
    <div className="flex p-4">
      <Button name="Install app" Icon={MonitorDown} className="px-4" onClick={install}>
        Install app
      </Button>
      {guide}
    </div>
  )
}
