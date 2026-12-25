import type { LucideIcon } from 'lucide-react'
import { EllipsisVertical, Share, Smartphone, SquarePlus } from 'lucide-react'
import { Card } from '../../ui/Card.tsx'

interface Step {
  Icon: LucideIcon
  text: string
}

export const firefoxAndroidSteps: Step[] = [
  { Icon: EllipsisVertical, text: 'Open the menu of Firefox' },
  { Icon: SquarePlus, text: 'Tap “Add to Home screen”' },
]

const iosSteps: Step[] = [
  { Icon: Share, text: 'Tap the Share button' },
  { Icon: SquarePlus, text: 'Tap “Add to Home Screen”' },
  { Icon: Smartphone, text: 'Open the app from your Home Screen' },
]

/** The steps on an iPhone or iPad, with the reason to take them. */
export function IosInstallSteps() {
  return (
    <>
      <InstallSteps steps={iosSteps} />
      <p>
        Safari deletes a tab’s data after 7 days without use, and data probably does not move to the
        installed app. So install before you start.
      </p>
    </>
  )
}

/** A short picture guide: what to tap, in order, each with the picture of it. */
export function InstallSteps({ steps }: { steps: Step[] }) {
  return (
    <ol className="flex flex-col gap-2">
      {steps.map(({ Icon, text }) => (
        <Card as="li" key={text} className="flex items-center gap-4 p-3" tone="fill">
          <Icon aria-hidden className="size-10 shrink-0" />
          <span className="font-bold">{text}</span>
        </Card>
      ))}
    </ol>
  )
}
