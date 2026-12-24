import { MonitorDown, X } from 'lucide-react'
import { useSessions } from '../../data/sessions.ts'
import { useCardDismissal } from '../../install/useInstall.ts'
import { IconButton } from '../../ui/Button.tsx'
import { Answer } from './Answer.tsx'
import { InstallGuide } from './InstallGuide.tsx'
import { useInstallAction } from './useInstallAction.ts'

/** Offers installing on Home, after the first finished Session (docs/first-run-install-update.md). */
export function InstallCard() {
  const { way, answer, setAnswer, install, guideOpen, closeGuide } = useInstallAction()
  const { dismissed, dismiss } = useCardDismissal()
  const hasSession = !!useSessions()?.length

  if (answer) return <Answer>{answer}</Answer>
  // An iPhone or iPad was asked on the first visit.
  if (!way || way === 'ios' || !hasSession || dismissed) return null

  return (
    <div className="flex items-center gap-2 rounded-2xl bg-card p-2 pl-4">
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
      {guideOpen && way !== 'prompt' && <InstallGuide way={way} onClose={closeGuide} />}
    </div>
  )
}
