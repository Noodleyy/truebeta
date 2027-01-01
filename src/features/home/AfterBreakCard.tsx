import { Check, ChevronRight, Play } from 'lucide-react'
import { useId } from 'react'
import type { HomePlan } from '../../data/cycleRules.ts'
import { finishCycle, goOnWithWeek, goToWeek } from '../../data/cycles.ts'
import { Subheading } from '../../domain-ui/Screen.tsx'
import { Alert } from '../../ui/Alert.tsx'
import { Button } from '../../ui/Button.tsx'
import { Card } from '../../ui/Card.tsx'
import { useSave } from '../../ui/useSave.ts'
import { planLinkId } from './planLinkId.ts'

/** Asks how to go on with a Plan after a break. Just training answers it too: with this week. */
export function AfterBreakCard({ plan, running, daysAway }: HomePlan) {
  const headingId = useId()
  const planId = useId()
  const { error, save } = useSave()
  if (!running || !daysAway) return null
  const { cycle, week, deload } = running

  // The card goes with its answer: the focus moves on to the Plan, which says where it now is.
  const answer = (write: () => Promise<void>) =>
    void save(write).then((saved) => {
      if (saved) document.getElementById(planLinkId(plan.id))?.focus()
    })
  const answerButton = (name: string, Icon: typeof Play, write: () => Promise<void>) => (
    <Button
      name={name}
      Icon={Icon}
      shape="wide"
      className="px-4 py-2"
      onClick={() => answer(write)}
    >
      {name}
    </Button>
  )

  return (
    <Card
      as="section"
      // With the name of the Plan, as two Plans can ask at once.
      aria-labelledby={`${headingId} ${planId}`}
      className="flex flex-col gap-3 p-4"
    >
      <Subheading className="text-lg font-bold">
        <span id={headingId}>Welcome back</span>
      </Subheading>
      <p>
        It has been {daysAway} days since your last workout of <span id={planId}>{plan.name}</span>.
        How do you want to go on?
      </p>
      <div className="flex flex-col gap-2">
        {answerButton(`Go on with week ${week}`, Play, () => goOnWithWeek(cycle.id))}
        {deload
          ? answerButton('Finish cycle', Check, () => finishCycle(cycle.id))
          : // In week 2 it is the same as starting again.
            week > 2 &&
            answerButton(`Go back to week ${week - 1}`, ChevronRight, () =>
              goToWeek(cycle.id, week - 1),
            )}
        {answerButton('Start again from week 1', ChevronRight, () => goToWeek(cycle.id, 1))}
      </div>
      {error && <Alert>{error}</Alert>}
    </Card>
  )
}
