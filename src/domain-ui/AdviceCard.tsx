import { Check, ChevronRight, Play, Plus, X, type LucideIcon } from 'lucide-react'
import { useId } from 'react'
import { useNavigate } from 'react-router'
import { answerAdvice, startCycle, type ShownAdvice } from '../data/cycles.ts'
import { Alert } from '../ui/Alert.tsx'
import { Button } from '../ui/Button.tsx'
import type { ButtonVariant } from '../ui/buttonClass.ts'
import { Card } from '../ui/Card.tsx'
import { Disclosure } from '../ui/Disclosure.tsx'
import { useSave } from '../ui/useSave.ts'
import { fromPlanState, paths } from './routes.ts'
import { Subheading } from './Screen.tsx'
import { WhatChanged } from './WhatChanged.tsx'
import { rememberScreen } from '../ui/screenHistory.ts'

/** A choice of the card: a button with its words. */
interface Choice {
  name: string
  Icon: LucideIcon
  variant?: ButtonVariant
  choose: () => void
}

/** What to do after a finished Cycle, until the athlete chooses. */
export function AdviceCard({
  advice,
  onAnswered,
}: {
  advice: ShownAdvice
  /** The card goes with its answer. `planId` is the Plan it was about, or the one that started. */
  onAnswered: (planId: string, started: boolean) => void
}) {
  const { cycleId, plan, other, otherPlan, advised, text, changes } = advice
  const navigate = useNavigate()
  const headingId = useId()
  const { error, save } = useSave()

  const answer = (write: () => Promise<unknown>, planId: string, started: boolean) => {
    const stayed = rememberScreen()
    void save(async () => {
      await write()
    }).then((saved) => saved && stayed() && onAnswered(planId, started))
  }
  const another = () => answer(() => startCycle(plan.id), plan.id, true)
  /** To the other plan: added on its page, started, or opened while it runs. */
  const change = () => {
    if (!otherPlan) {
      void navigate(paths.builtInPlan(other.id), { state: fromPlanState(plan.id) })
    } else if (otherPlan.running) {
      void save(async () => {
        const stayed = rememberScreen()
        await answerAdvice(cycleId)
        if (stayed()) await navigate(paths.plan(otherPlan.id))
      })
    } else {
      answer(() => startCycle(otherPlan.id), otherPlan.id, true)
    }
  }
  const toOther = `${otherPlan ? 'Start' : 'Add'} ${other.name}`
  const ChangeIcon = otherPlan ? Play : Plus

  const choices: Choice[] =
    advised.what === 'ask'
      ? [
          { name: advised.yes, Icon: Check, variant: 'primary', choose: another },
          { name: advised.no, Icon: X, variant: 'primary', choose: change },
        ]
      : advised.what === 'change'
        ? [
            { name: toOther, Icon: ChangeIcon, variant: 'primary', choose: change },
            { name: advised.again, Icon: ChevronRight, choose: another },
          ]
        : [
            { name: 'Start another cycle', Icon: Play, variant: 'primary', choose: another },
            { name: `${toOther} instead`, Icon: ChevronRight, choose: change },
          ]
  choices.push({
    name: 'Not now',
    Icon: X,
    variant: 'quiet',
    choose: () => answer(() => answerAdvice(cycleId), plan.id, false),
  })

  const ask = advised.what === 'ask'
  return (
    <Card
      as="section"
      aria-labelledby={headingId}
      className="flex flex-col gap-3 border-2 border-accent p-4"
    >
      <Subheading className="text-lg font-bold">
        <span id={headingId}>{plan.name} is finished</span>
      </Subheading>
      {!ask && <p>{text}</p>}
      {/* Open when it is what the question is about. */}
      <Disclosure summary="What changed" defaultOpen={ask}>
        <div className="border-t border-edge">
          <WhatChanged changes={changes} />
        </div>
      </Disclosure>
      {ask && <p className="font-bold">{text}</p>}
      <div className="flex flex-col gap-2">
        {choices.map(({ name, Icon, variant, choose }) => (
          <Button
            key={name}
            name={name}
            Icon={Icon}
            shape="wide"
            className="px-4 py-2"
            onClick={choose}
            {...(variant && { variant })}
          >
            {name}
          </Button>
        ))}
      </div>
      {error && <Alert>{error}</Alert>}
    </Card>
  )
}
