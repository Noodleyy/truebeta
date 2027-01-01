// PROTOTYPE for ticket 206, throwaway. Four ways to make the plan, all with the flowchart that the
// owner liked: A one flowchart that is the plan, B a part on each screen, C the questions and then
// the list, D the flowchart that scrolls along. `?v=` chooses, the bar at the top switches.
import { clsx } from 'clsx'
import { ArrowRight, Check, ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Screen } from '../domain-ui/Screen.tsx'
import { Button } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { Stepper } from '../ui/Stepper.tsx'
import { Switch } from '../ui/Switch.tsx'
import { useDesktop } from '../ui/useDesktop.ts'
import { Ask, Line, Outcome } from './Chart.tsx'
import { CalfTest, Choices } from './ChoosePart.tsx'
import { SavePart } from './Finish.tsx'
import { Guided } from './Guided.tsx'
import {
  choose,
  link,
  optionWith,
  partName,
  parts,
  useMaking,
  variant,
  type PartId,
} from './plan.ts'
import { questions } from './questions.ts'

const title = 'Your pancake plan'
export const Hint = () => {
  const { hint } = useMaking()
  return hint ? <p className="px-4 pt-2 text-sm text-muted">{hint}</p> : null
}

export function MakePlan() {
  if (variant === 'D') return <Guided />
  return variant === 'A' ? <OneChart /> : variant === 'B' ? <StepByStep /> : <QuestionsFirst />
}

/** A: the flowchart is the workout, from top to bottom. Nothing comes after it. */
function OneChart() {
  const { plan } = useMaking()
  return (
    <Screen title={title} back={link('/pancake')}>
      <p className="text-muted">
        Two questions choose your stretches. The pencil gives you another one.
      </p>
      <div className="flex flex-col">
        {questions.map((question) => (
          <div key={question.id} className="flex flex-col">
            <Ask question={question} />
            <div aria-live="polite">
              <Outcome part={question.part} />
            </div>
            <Line on={Boolean(plan[question.part])} />
          </div>
        ))}
        <div aria-live="polite">
          <Outcome part="finish" />
          <Hint />
        </div>
      </div>
      <LoosenSwitch />
      <SavePart />
    </Screen>
  )
}
export function LoosenSwitch() {
  const { plan } = useMaking()
  const on = plan.loosen?.id !== 'none'
  return (
    <Card className="flex flex-col">
      <Switch
        label="Stretch your calves first"
        explanation="Do your pancake, stretch your calves, do it again. Deeper? Then turn this on."
        checked={on}
        onChange={(next) => choose('loosen', { id: next ? 'calf' : 'none' })}
      />
    </Card>
  )
}

/** B: a screen for each part, with everything to choose from in view. The list comes last. */
const order: PartId[] = ['legs', 'main', 'finish', 'loosen']
function StepByStep() {
  const [query] = useSearchParams()
  const at = Math.min(order.length, Math.max(0, Number(query.get('step') ?? 1) - 1))
  const { plan } = useMaking()
  const navigate = useNavigate()
  const heading = useRef<HTMLHeadingElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (!first.current) {
      scrollTo(0, 0)
      heading.current?.focus()
    }
    first.current = false
  }, [at])
  const part = order[at]
  const question = questions.find((each) => each.part === part)
  const names = [...order.map(partName), 'Your plan']
  return (
    <Screen title={title} back={at === 0 ? link('/pancake') : link('/pancake/plan', at)}>
      <nav aria-label="Steps">
        <ol className="relative flex justify-between before:absolute before:inset-x-[10%] before:top-5 before:border-t-2 before:border-dashed before:border-edge">
          {names.map((name, each) => (
            <li key={name} className="relative flex w-1/5 flex-col items-center gap-1">
              <Link
                to={link('/pancake/plan', each + 1)}
                aria-current={each === at ? 'step' : undefined}
                className={clsx(
                  'flex flex-col items-center gap-1 text-center text-xs leading-tight',
                  each === at ? 'font-bold' : 'text-muted',
                )}
              >
                <span
                  className={clsx(
                    'flex size-11 items-center justify-center rounded-hold border-2 text-base font-bold',
                    each === at
                      ? 'border-accent bg-accent text-on-accent'
                      : 'border-edge bg-card text-text',
                  )}
                >
                  {each < at && plan[order[each]!] ? (
                    <Check aria-label="Done" className="size-5" />
                  ) : (
                    each + 1
                  )}
                </span>
                {name}
              </Link>
            </li>
          ))}
        </ol>
      </nav>
      <h2 ref={heading} tabIndex={-1} className="text-xl font-bold outline-none">
        {names[at]}
      </h2>
      {part ? (
        <>
          {question && (
            <div>
              <Ask question={question} />
              <div aria-live="polite">
                <Why part={part} />
              </div>
            </div>
          )}
          {part === 'finish' && (
            <div aria-live="polite">
              <Why part="finish" />
              <Hint />
            </div>
          )}
          {part === 'loosen' && <CalfTest />}
          <Choices key={part} part={part} slot={plan[part]} onPick={(slot) => choose(part, slot)} />
          <Button
            name="Next"
            Icon={ArrowRight}
            variant="primary"
            shape="wide"
            className="sticky bottom-20 z-10 lg:bottom-4"
            onClick={() => void navigate(link('/pancake/plan', at + 2))}
          >
            Next
          </Button>
        </>
      ) : (
        <>
          <Card as="ol" aria-label="Your plan" className="divide-y divide-edge">
            {parts.map(({ id, name }) => {
              const slot = plan[id]
              const option = slot && slot.id !== 'none' ? optionWith(slot.id) : undefined
              return (
                <li key={id}>
                  <Link
                    to={link('/pancake/plan', order.indexOf(id) + 1)}
                    data-press-row
                    className="flex min-h-14 flex-col justify-center px-4 py-2 -outline-offset-2"
                  >
                    <span className="text-sm text-muted">{name}</span>
                    <span className={option ? 'font-bold' : 'text-muted'}>
                      {option ? option.name : slot ? 'Left out' : 'Not chosen yet'}
                      {option && slot?.step && <span className="font-normal"> · {slot.step}</span>}
                    </span>
                    {option && <span className="text-sm">{option.dose}</span>}
                  </Link>
                </li>
              )
            })}
          </Card>
          <SavePart />
        </>
      )}
    </Screen>
  )
}
function Why({ part }: { part: PartId }) {
  const { suggested } = useMaking()
  const advised = suggested[part]
  return (
    <Card className={clsx('px-4 py-3 text-center', advised && 'border-2 border-accent')}>
      {advised ? (
        <>
          <b>{optionWith(advised.id).name}.</b> {advised.why}
        </>
      ) : part === 'finish' ? (
        'This follows from how far you lean forward. Or pick one yourself.'
      ) : (
        'Your answer picks one of these. Or pick one yourself.'
      )}
    </Card>
  )
}

/** C: only the questions, and then the whole list, where each part opens in its place. */
function QuestionsFirst() {
  const [query] = useSearchParams()
  const desktop = useDesktop()
  const navigate = useNavigate()
  const { answers } = useMaking()
  const onPlan = query.get('step') === '2'
  const list = (
    <div className="flex flex-col gap-4">
      {desktop && <h2 className="text-lg font-bold">Your plan</h2>}
      <PlanList />
      <SavePart />
    </div>
  )
  const asking = (
    <div className="flex flex-col">
      {questions.map((question, at) => (
        <div key={question.id}>
          <Ask question={question} leads={at === 0 || !desktop} />
        </div>
      ))}
      {!desktop && (
        <Button
          name="See my plan"
          Icon={ArrowRight}
          variant="primary"
          shape="wide"
          onClick={() => void navigate(link('/pancake/plan', 2))}
        >
          {answers.knees && answers.pancake ? 'See my plan' : 'Skip the questions'}
        </Button>
      )}
    </div>
  )
  if (desktop)
    return (
      <Screen title={title} back={link('/pancake')} wideAside aside={list}>
        {asking}
      </Screen>
    )
  return (
    <Screen title={title} back={onPlan ? link('/pancake/plan') : link('/pancake')}>
      {onPlan ? list : asking}
    </Screen>
  )
}
function PlanList() {
  const { plan, suggested } = useMaking()
  const [open, setOpen] = useState<PartId>()
  return (
    <ul aria-label="Your plan" className="flex flex-col gap-2">
      {parts.map(({ id, name }) => {
        const slot = plan[id]
        const option = slot && slot.id !== 'none' ? optionWith(slot.id) : undefined
        const advised = suggested[id]
        return (
          <li key={id} className="rounded-hold-wide bg-card">
            <button
              type="button"
              aria-expanded={open === id}
              onClick={() => setOpen(open === id ? undefined : id)}
              className="flex min-h-14 w-full cursor-pointer items-center gap-2 rounded-[inherit] px-4 py-2 text-left"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm text-muted">{name}</span>
                <span className={option ? 'font-bold' : 'text-muted'}>
                  {option ? option.name : slot ? 'Left out' : 'Choose one'}
                  {option && slot?.step && <span className="font-normal"> · {slot.step}</span>}
                </span>
                {option && <span className="text-sm">{option.dose}</span>}
              </span>
              <ChevronDown
                aria-hidden
                className={clsx('size-5 shrink-0', open === id && 'rotate-180')}
              />
            </button>
            {open === id && (
              <div className="flex flex-col gap-3 px-3 pb-4">
                {id === 'loosen' && <CalfTest />}
                {advised && (
                  <p>
                    <b>Why {optionWith(advised.id).name}?</b> {advised.why}
                  </p>
                )}
                {id === 'finish' && <Hint />}
                <Choices part={id} slot={slot} onPick={(next) => choose(id, next)} />
                {option && <Dose key={option.id} sets={option.sets} kg={option.kg} />}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
/** Only to feel what changing the dose here would be like: it goes nowhere. */
function Dose({ sets: start, kg: startKg }: { sets: number; kg: number | undefined }) {
  const [sets, setSets] = useState(start)
  const [kg, setKg] = useState(startKg ?? 0)
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-2">
      <div>
        <p className="text-sm font-bold">Sets</p>
        <Stepper label="sets" value={sets} min={1} onChange={setSets} />
      </div>
      <div>
        <p className="text-sm font-bold">Weight, kg</p>
        <Stepper label="weight" value={kg} min={0} onChange={setKg} />
      </div>
    </div>
  )
}
