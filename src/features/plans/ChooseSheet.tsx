import { Check } from 'lucide-react'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { BuiltInPlan } from '../../data/builtInPlans.ts'
import type { CategoryOptions, ExerciseOption } from '../../data/offeredPlans.ts'
import { describeRange } from '../../domain-ui/dose.ts'
import { Button } from '../../ui/Button.tsx'
import { RadioPills } from '../../ui/RadioPills.tsx'
import { RadioRows } from '../../ui/RadioRows.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { Tag } from '../../ui/Tag.tsx'

type Category = BuiltInPlan['categories'][number]

/** What to pick, by what can be done within the range. */
function help({ amount, exercises }: Category, steps: boolean) {
  const hold = exercises[0]!.measureType === 'seconds'
  const within = `for ${describeRange(amount).replace('–', ' to ')} ${hold ? 'seconds' : 'reps'} in every set.`
  return `Pick ${steps ? 'a step' : 'one'} you can ${hold ? 'hold' : 'do'} ${within}`
}

const row = (option: ExerciseOption, tagged: boolean) => ({
  key: option.key,
  value: option.key,
  label: (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-bold break-words">{option.name}</span>
        {option.comesBack && <span className="text-sm">Comes back from Archived</span>}
      </span>
      {tagged && option.own && <Tag filled>Yours</Tag>}
    </>
  ),
})

/** The Exercise of one category, and the step to start on. Every tap is taken at once. */
export function ChooseSheet({
  category,
  options: { offered, others },
  chosen,
  step,
  onChoose,
  onClose,
}: {
  category: Category
  options: CategoryOptions
  chosen: ExerciseOption
  step: string | undefined
  onChoose: (option: ExerciseOption, step: string | undefined) => void
  onClose: () => void
}) {
  const [asked, setAsked] = useState(() => others.some((each) => each.key === chosen.key))
  const firstOther = useRef<HTMLInputElement>(null)
  const choose = (key: string) => {
    const option = [...offered, ...others].find((each) => each.key === key)!
    onChoose(option, option.step)
  }
  return (
    <Sheet title={category.name} onClose={onClose}>
      <RadioRows
        legend="Exercise"
        choices={offered.map((each) => row(each, true))}
        isChosen={(key) => key === chosen.key}
        onChange={choose}
      />
      {asked ? (
        <RadioRows
          legend="Your other exercises"
          focusRef={firstOther}
          choices={others.map((each) => row(each, false))}
          isChosen={(key) => key === chosen.key}
          onChange={choose}
        />
      ) : (
        others.length > 0 && (
          <button
            type="button"
            className="min-h-11 cursor-pointer self-start rounded-hold-wide px-4 text-left font-bold underline underline-offset-4"
            onClick={() => {
              // The button goes, so the focus moves on to what it brought.
              flushSync(() => setAsked(true))
              firstOther.current?.focus()
            }}
          >
            Use another exercise of mine
          </button>
        )
      )}
      {chosen.steps.length > 0 ? (
        <RadioPills
          // Another Exercise has other steps.
          key={chosen.key}
          legend={help(category, true)}
          choices={chosen.steps}
          value={step}
          onChange={(next) => onChoose(chosen, next)}
        />
      ) : (
        <p>{help(category, false)}</p>
      )}
      <Button name="Done" Icon={Check} variant="primary" shape="wide" onClick={onClose}>
        Done
      </Button>
    </Sheet>
  )
}
