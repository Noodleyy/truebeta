import { MonitorDown, X } from 'lucide-react'
import { useInstallCard } from '../../data/install.ts'
import { IconButton } from '../../ui/Button.tsx'
import { Answer } from '../../ui/Answer.tsx'
import { useInstallAction } from './useInstallAction.tsx'
import { Card } from '../../ui/Card.tsx'

/** Offers installing on Home, after the first finished Session (docs/first-run-install-update.md). */
export function InstallCard() {
  const { way, answer, setAnswer, install, guide } = useInstallAction()
  const { due, dismiss } = useInstallCard()

  if (answer) return <Answer>{answer}</Answer>
  // An iPhone or iPad was asked on the first visit.
  if (!way || way === 'ios' || !due) return null

  return (
    <Card className="flex items-center gap-2 p-2 pl-4">
      <span className="min-w-0 flex-1 font-bold">Install the app</span>
      <IconButton name="Install app" Icon={MonitorDown} variant="primary" onClick={install} />
      <IconButton
        name="Dismiss"
        Icon={X}
        variant="quiet"
        onClick={() => {
          dismiss()
          setAnswer('You can still install it from Settings.')
        }}
      />
      {guide}
    </Card>
  )
}
