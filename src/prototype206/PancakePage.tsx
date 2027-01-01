// PROTOTYPE for ticket 206, throwaway. The Pancake page, only as far as making and changing the plan
// needs it. How it really looks is ticket 202.
import { Pencil, Play, Replace, Route } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { paths } from '../domain-ui/routes.ts'
import { Screen } from '../domain-ui/Screen.tsx'
import { ExplainButton } from '../prototype208/Explain.tsx'
import { Button, IconButton } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { Disclosure } from '../ui/Disclosure.tsx'
import { UndoMessage } from '../ui/UndoMessage.tsx'
import { ChoosePart } from './ChoosePart.tsx'
import { Safety } from './Finish.tsx'
import { link, optionWith, parts, swap, undo, useMaking, type PartId, type Plan } from './plan.ts'

export function PancakePage() {
  const { saved, started, extra, done } = useMaking()
  const navigate = useNavigate()
  const [open, setOpen] = useState<{ part: PartId; before: Plan }>()
  const [stub, setStub] = useState(false)
  const make = (word: string, primary: boolean) => (
    <Button
      name={word}
      Icon={Route}
      variant={primary ? 'primary' : 'quiet'}
      shape="wide"
      onClick={() => void navigate(link('/pancake/plan'))}
    >
      {word}
    </Button>
  )
  return (
    <Screen title="Pancake" back={paths.home()}>
      {!saved ? (
        <Card className="flex flex-col gap-3 p-4">
          <h2 className="text-lg font-bold">
            {started ? 'You have started on your plan' : 'Make your own plan'}
          </h2>
          <p>Two questions, and you have a short workout for your pancake.</p>
          {make(started ? 'Go on with your plan' : 'Make your plan', true)}
        </Card>
      ) : (
        <>
          <UndoMessage
            message={done?.message}
            onUndo={() => {
              undo()
              return Promise.resolve()
            }}
          />
          <h2 className="text-lg font-bold">Your plan</h2>
          <Card as="ul" aria-label="Your plan" className="divide-y divide-edge">
            {parts.map(({ id, name }) => {
              const slot = saved[id]
              if (!slot || slot.id === 'none') return null
              const option = optionWith(slot.id)
              return (
                <li key={id} className="flex items-center gap-1 py-3 pr-2 pl-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-muted">{name}</p>
                    <p className="font-bold">
                      {option.name}
                      {slot.step && <span className="font-normal"> · {slot.step}</span>}
                    </p>
                    <p className="text-sm">{option.dose}</p>
                  </div>
                  <ExplainButton name={option.name.replace('’', "'")} />
                  <IconButton
                    name={`Another stretch for ${name}`}
                    Icon={Replace}
                    variant="quiet"
                    aria-haspopup="dialog"
                    onClick={() => setOpen({ part: id, before: saved })}
                  />
                </li>
              )
            })}
            {extra.map((name) => (
              <li key={name} className="px-4 py-3">
                <p className="text-sm text-muted">Added by you</p>
                <p className="font-bold">{name}</p>
                <p className="text-sm">3 × 20 s</p>
              </li>
            ))}
          </Card>
          <Button
            name="Start"
            Icon={Play}
            variant="primary"
            shape="wide"
            onClick={() => setStub(true)}
          >
            Start
          </Button>
          <Button name="Edit" Icon={Pencil} shape="wide" onClick={() => setStub(true)}>
            Edit sets, reps and order
          </Button>
          {stub && (
            <p role="status">Not in this prototype: it is the logging screen or editor of now.</p>
          )}
          {make(started ? 'Go on with your new plan' : 'Make your plan again', false)}
        </>
      )}
      <Disclosure summary="Stretching safely">
        <div className="px-4 pb-4">
          <Safety />
        </div>
      </Disclosure>
      {open && saved && (
        <ChoosePart
          part={open.part}
          slot={saved[open.part]}
          onPick={(slot) => swap(open.part, slot, open.before)}
          onClose={() => setOpen(undefined)}
        />
      )}
    </Screen>
  )
}
