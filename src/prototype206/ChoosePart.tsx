// PROTOTYPE for ticket 206, throwaway. The stretches to choose from for one part: in a sheet, or as
// a piece of a screen.
import { Check, Search } from 'lucide-react'
import { useId, useState } from 'react'
import { ExplainButton } from '../prototype208/Explain.tsx'
import { Button } from '../ui/Button.tsx'
import { RadioPills } from '../ui/RadioPills.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import { Tag } from '../ui/Tag.tsx'
import {
  already,
  choose,
  optionsFor,
  optionWith,
  ownOptions,
  partName,
  useMaking,
  type Option,
  type PartId,
  type Slot,
} from './plan.ts'

function Row({
  name,
  option,
  checked,
  suggested,
  now,
  onPick,
}: {
  name: string
  option: Option
  checked: boolean
  suggested: boolean
  now: boolean
  onPick: () => void
}) {
  return (
    <div className="flex items-center gap-1">
      <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-hold-wide border-2 border-edge px-4 py-2 has-checked:border-accent has-checked:bg-fill has-focus-visible:outline-2 has-focus-visible:outline-accent">
        <input
          type="radio"
          name={name}
          checked={checked}
          onChange={onPick}
          className="accent-accent"
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-bold">
            {option.name}
            {suggested && <Tag>Suggested</Tag>}
            {now && <Tag filled>In your plan</Tag>}
            {already[option.id] === 'yours' && <Tag filled>Yours</Tag>}
          </span>
          <span className="text-sm">{option.sentence}</span>
          <span className="text-sm text-muted">{option.dose}</span>
          {already[option.id] === 'archived' && (
            <span className="text-sm">Comes back from Archived</span>
          )}
        </span>
      </label>
      {option.part && (
        <div className="w-11 shrink-0">
          <ExplainButton name={option.name.replace('’', "'")} />
        </div>
      )}
    </div>
  )
}

export function Choices({
  part,
  slot,
  onPick,
}: {
  part: PartId
  slot: Slot | undefined
  onPick: (slot: Slot) => void
}) {
  const { suggested, saved } = useMaking()
  const name = useId()
  const [asked, setAsked] = useState(() => ownOptions.some(({ id }) => id === slot?.id))
  const advised = suggested[part]
  // The suggestion first.
  const offered = optionsFor(part).sort(
    (a, b) => Number(b.id === advised?.id) - Number(a.id === advised?.id),
  )
  const row = (option: Option) => (
    <Row
      key={option.id}
      name={name}
      option={option}
      checked={option.id === slot?.id}
      suggested={option.id === advised?.id}
      now={option.id === saved?.[part]?.id}
      onPick={() =>
        onPick({
          id: option.id,
          step: option.id === advised?.id ? advised.step : option.steps?.[0],
        })
      }
    />
  )
  const steps = slot && slot.id !== 'none' ? optionWith(slot.id).steps : undefined
  return (
    <>
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="sr-only">Stretch for {partName(part)}</legend>
        {offered.map(row)}
        {asked && ownOptions.map(row)}
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-hold-wide border-2 border-dashed border-edge px-4 py-2 has-checked:border-accent has-checked:bg-fill has-focus-visible:outline-2 has-focus-visible:outline-accent">
          <input
            type="radio"
            name={name}
            checked={slot?.id === 'none'}
            onChange={() => onPick({ id: 'none' })}
            className="accent-accent"
          />
          Leave this part out
        </label>
      </fieldset>
      {!asked && (
        <Button
          name="Use another exercise of mine"
          Icon={Search}
          variant="quiet"
          shape="wide"
          className="px-4"
          onClick={() => setAsked(true)}
        >
          Use another exercise of mine
        </Button>
      )}
      {steps && (
        <RadioPills
          key={slot!.id}
          legend="Start with"
          choices={steps}
          value={slot!.step}
          onChange={(step) => onPick({ id: slot!.id, step })}
        />
      )}
    </>
  )
}

export function ChoosePart({
  part,
  slot,
  onPick = (next) => choose(part, next),
  onClose,
}: {
  part: PartId
  /** Without one it is that of the plan that is being made. */
  slot?: Slot | undefined
  onPick?: (slot: Slot) => void
  onClose: () => void
}) {
  const { plan } = useMaking()
  return (
    <Sheet title={partName(part)} onClose={onClose}>
      {part === 'loosen' && <CalfTest />}
      <Choices part={part} slot={slot ?? plan[part]} onPick={onPick} />
      <Button name="Done" Icon={Check} variant="primary" shape="wide" onClick={onClose}>
        Done
      </Button>
    </Sheet>
  )
}

export const CalfTest = () => (
  <p>
    Does this help you? Do your pancake, stretch your calves, and do your pancake again. Deeper now?
    Then add it.
  </p>
)
