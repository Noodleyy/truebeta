import { useState } from 'react'
import { useInstall } from '../../install/useInstall.ts'
import { InstallGuide } from './InstallGuide.tsx'

const promptAnswers = {
  accepted: 'The app is being installed.',
  dismissed: 'Not installed. Your browser may offer it again later.',
}

/** What the install button does, on Home and in Settings. */
export function useInstallAction() {
  const { way, prompt } = useInstall()
  const [answer, setAnswer] = useState<string>()
  const [guideOpen, setGuideOpen] = useState(false)

  const install = async () => {
    if (way !== 'prompt') return setGuideOpen(true)
    const outcome = await prompt()
    if (outcome) setAnswer(promptAnswers[outcome])
  }

  return {
    way,
    answer,
    setAnswer,
    install: () => void install(),
    guide: guideOpen && way && way !== 'prompt' && (
      <InstallGuide way={way} onClose={() => setGuideOpen(false)} />
    ),
  }
}
