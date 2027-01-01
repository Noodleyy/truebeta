// PROTOTYPE for ticket 208, throwaway. Making the plan as a flowchart: each answer draws the line to
// the stretch that it leads to. How it really works is for ticket 206.
import { clsx } from 'clsx'
import { Check } from 'lucide-react'
import { lazy, Suspense, useId } from 'react'
import { useNavigate } from 'react-router'
import { useMode, usePalette } from '../data/appearance.ts'
import { paths } from '../domain-ui/routes.ts'
import { Screen } from '../domain-ui/Screen.tsx'
import { Button } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { ExplainButton } from './Explain.tsx'
import { optionsQuery, useOptions } from './options.ts'
import { answer, finishOf, questions, usePlan, type Question } from './plan.ts'
import { stretchWith } from './stretches.ts'

const StillFigure = lazy(() => import('./StageD.tsx').then((all) => ({ default: all.StillFigure })))

/** The lines between a question and its answers, or between the answers and where they lead. */
function Lines({ count, chosen, down }: { count: number; chosen: number; down: boolean }) {
  const x = (at: number) => ((at + 0.5) / count) * 100
  const path = (at: number) => (down ? `M50 0V14H${x(at)}V28` : `M${x(at)} 0V14H50V28`)
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 28"
      preserveAspectRatio="none"
      className="h-7 w-full overflow-visible fill-none"
    >
      {Array.from({ length: count }, (_, at) => at)
        .filter((at) => down || chosen < 0 || at === chosen)
        .map((at) => (
          <path
            key={at}
            d={path(at)}
            vectorEffect="non-scaling-stroke"
            strokeWidth="2"
            className="stroke-edge"
            strokeDasharray={!down && chosen < 0 ? '4 5' : undefined}
          />
        ))}
      {chosen >= 0 && (
        <path
          d={path(chosen)}
          vectorEffect="non-scaling-stroke"
          strokeWidth="5"
          strokeLinejoin="round"
          className="stroke-accent"
        />
      )}
    </svg>
  )
}
const Line = ({ on }: { on: boolean }) => (
  <div
    aria-hidden
    className={clsx(
      'mx-auto h-7',
      on ? 'w-[5px] bg-accent' : 'w-0 border-l-2 border-dashed border-edge',
    )}
  />
)

/** The stretch that the answers lead to, or an empty place for it. */
function Outcome({
  part,
  to,
}: {
  part: string
  to: { to: string; extra?: string; why: string } | undefined
}) {
  if (!to)
    return (
      <p className="rounded-hold-wide border-2 border-dashed border-edge px-4 py-3 text-center text-muted">
        {part}
      </p>
    )
  const stretch = stretchWith(to.to)
  return (
    <div
      key={`${to.to}${to.extra}`}
      className="flex items-center gap-2 rounded-hold-wide border-2 border-accent bg-card py-3 pr-2 pl-4 motion-full:animate-pop"
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted">{part}</p>
        <p className="font-bold">
          {stretch.name}
          {to.extra && <span className="font-normal"> · {to.extra}</span>}
        </p>
        <p className="text-sm">{to.why}</p>
      </div>
      <ExplainButton name={stretch.name} />
    </div>
  )
}

function Ask({ question, chosen }: { question: Question; chosen: number }) {
  const name = useId()
  const look = `${usePalette()} ${useMode()}`
  const { figure } = useOptions()
  const columns = question.answers.length
  return (
    <fieldset className="min-w-0">
      <legend className="float-left w-full">
        <Card className="px-4 py-3 text-center font-bold">{question.ask}</Card>
      </legend>
      <div className="clear-both">
        <Lines count={columns} chosen={chosen} down />
        <div className={clsx('grid', columns === 2 ? 'grid-cols-2' : 'grid-cols-4')}>
          {question.answers.map((each, at) => (
            <div key={each.id} className={clsx('flex', columns === 2 ? 'px-4' : 'px-0.5 lg:px-2')}>
              <label
                className={clsx(
                  'flex w-full cursor-pointer flex-col items-center overflow-hidden rounded-hold-wide border-2 pb-2 text-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent',
                  at === chosen ? 'border-accent bg-fill' : 'border-edge bg-card',
                )}
              >
                <input
                  type="radio"
                  name={name}
                  checked={at === chosen}
                  onChange={() => answer({ [question.id]: each.id })}
                  className="sr-only"
                />
                <Suspense fallback={<div className="aspect-[4/3] w-full" />}>
                  <StillFigure
                    style={figure}
                    stretch={stretchWith(question.figure)}
                    pose={each.pose}
                    look={look}
                    className="aspect-[4/3] w-full"
                  />
                </Suspense>
                <span
                  className={clsx(
                    'flex flex-1 items-center gap-1 px-1 leading-tight',
                    columns === 2 ? 'font-bold' : 'text-xs font-bold lg:text-sm',
                  )}
                >
                  {at === chosen && columns === 2 && <Check aria-hidden className="size-5" />}
                  {each.word}
                </span>
              </label>
            </div>
          ))}
        </div>
        <Lines count={columns} chosen={chosen} down={false} />
      </div>
    </fieldset>
  )
}

export function PlanFlow() {
  const { given } = usePlan()
  const navigate = useNavigate()
  const chosen = questions.map((each) => each.answers.findIndex(({ id }) => id === given[each.id]))
  const finish = given.pancake ? finishOf(given.pancake) : undefined
  const ready = chosen.every((each) => each >= 0)
  return (
    <Screen title="Your pancake plan" back={paths.home()}>
      <p className="text-muted">Two questions choose your stretches. You can change them later.</p>
      <div className="flex flex-col">
        {questions.map((question, at) => (
          <div key={question.id} className="flex flex-col">
            <Ask question={question} chosen={chosen[at]!} />
            <div aria-live="polite">
              <Outcome part={question.part} to={question.answers[chosen[at]!]} />
            </div>
            <Line on={chosen[at]! >= 0} />
          </div>
        ))}
        <Outcome part="Finish" to={finish} />
      </div>
      <Button
        name="Use this plan"
        Icon={Check}
        variant="primary"
        shape="wide"
        aria-disabled={!ready}
        onClick={() => ready && void navigate(`/pancake${optionsQuery()}`)}
      >
        Use this plan
      </Button>
    </Screen>
  )
}
