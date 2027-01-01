// PROTOTYPE for ticket 206, throwaway. D: the flowchart leads the way. An answer scrolls on to what
// it leads to, and the next question. Two answers on a row, so that the figures are large enough.
import { clsx } from 'clsx'
import { ArrowDown, Check } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef } from 'react'
import { useMode, usePalette } from '../data/appearance.ts'
import { Screen } from '../domain-ui/Screen.tsx'
import { stretchWith, type Stretch } from '../prototype208/stretches.ts'
import { Button } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { useDesktop } from '../ui/useDesktop.ts'
import { Line, Outcome } from './Chart.tsx'
import { SavePart } from './Finish.tsx'
import { Hint, LoosenSwitch } from './MakePlan.tsx'
import { answer, link, measurement, useMaking } from './plan.ts'
import { questions, type Question } from './questions.ts'

const StillFigure = lazy(() =>
  import('../prototype208/StageD.tsx').then((all) => ({ default: all.StillFigure })),
)
/**
 * Closer by than in the sheet, without muscles, which are not what is asked. `wider` is for the wide
 * picture from 1024 px, which would cut off the head.
 */
const shown = (id: string, view: Partial<Stretch['view']>, wider = 1): Stretch => {
  const stretch = stretchWith(id)
  const all = { ...stretch.view, ...view }
  return { ...stretch, zones: {}, view: { ...all, width: all.width * wider } }
}
const figuresFor = (wider: number): Record<Question['id'], Stretch> => ({
  knees: shown('tailor', { width: 1.45, height: 0.42 }, wider),
  // From the side: a round back and a flat one look different there.
  pancake: shown('good-morning', { width: 1.65, height: 0.34, turn: 70, tilt: 10 }, wider),
})
const figures = { phone: figuresFor(1), desktop: figuresFor(1.42) }

/** After the eye has seen what was chosen. At once with reduced motion. */
const pause = 450
const lessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Guided() {
  const { plan } = useMaking()
  /** What each answer leads to, which goes to the top of the screen. */
  const stops = useRef<(HTMLDivElement | null)[]>([])
  const waiting = useRef<number>(undefined)
  useEffect(() => () => clearTimeout(waiting.current), [])
  const goOn = (at: number) => {
    clearTimeout(waiting.current)
    waiting.current = window.setTimeout(
      () => {
        const stop = stops.current[at]
        // The focus goes along, for the keyboard and a screen reader.
        stop?.focus({ preventScroll: true })
        stop?.scrollIntoView({ behavior: lessMotion() ? 'instant' : 'smooth', block: 'start' })
      },
      lessMotion() ? 0 : pause,
    )
  }
  const reached = questions.findIndex(({ part }) => !plan[part])
  const asked = reached < 0 ? questions : questions.slice(0, reached + 1)
  return (
    <Screen title="Your pancake plan" back={link('/pancake')}>
      <div className="flex flex-col">
        {asked.map((question, at) => (
          <div key={question.id} className="flex flex-col">
            <BigAsk question={question} at={at} onGoOn={() => goOn(at)} />
            <div
              ref={(element) => {
                stops.current[at] = element
              }}
              tabIndex={-1}
              role="group"
              aria-label={`Your stretch, and what comes next`}
              className="scroll-mt-16 outline-none"
            >
              <Outcome part={question.part} />
            </div>
            {plan[question.part] && <Line on />}
          </div>
        ))}
        {reached < 0 && (
          <div>
            <Outcome part="finish" />
            <Hint />
          </div>
        )}
      </div>
      {reached < 0 ? (
        <>
          <LoosenSwitch />
          <SavePart />
        </>
      ) : (
        // Room to scroll the question to the top.
        <div aria-hidden className="h-[35dvh]" />
      )}
    </Screen>
  )
}

function BigAsk({ question, at, onGoOn }: { question: Question; at: number; onGoOn: () => void }) {
  const { answers } = useMaking()
  const look = `${usePalette()} ${useMode()}`
  const figure = figures[useDesktop() ? 'desktop' : 'phone'][question.id]
  const chosen = question.answers.findIndex(({ id }) => id === answers[question.id])
  const filledIn = question.id === 'pancake' && measurement && chosen >= 0
  const trunk = chosen >= 0 ? 'w-[5px] bg-accent' : 'w-0.5 bg-edge'
  return (
    <section aria-labelledby={`ask-${question.id}`}>
      <Card className="px-4 py-3 text-center">
        <p className="text-sm text-muted">
          Question {at + 1} of {questions.length}
        </p>
        <h2 id={`ask-${question.id}`} className="text-lg leading-snug font-bold">
          {question.ask}
        </h2>
        {filledIn && <p className="text-sm text-muted">{measurement}</p>}
      </Card>
      {/* The line runs down between the two columns, with a branch to each answer. */}
      <div className="relative py-5">
        <div aria-hidden className={clsx('absolute inset-y-0 left-1/2 -translate-x-1/2', trunk)} />
        <ul className="grid grid-cols-2 gap-x-7 gap-y-3">
          {question.answers.map((each, index) => {
            const on = index === chosen
            return (
              <li key={each.id} className="relative flex">
                <span
                  aria-hidden
                  className={clsx(
                    'absolute top-1/2 w-3.5 -translate-y-1/2',
                    index % 2 ? 'right-full' : 'left-full',
                    on ? 'h-[5px] bg-accent' : 'h-0.5 bg-edge',
                  )}
                />
                {/* Buttons, not radios: arrow keys would choose, and scroll, at every answer. */}
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    answer(question, each.id)
                    onGoOn()
                  }}
                  className={clsx(
                    'relative flex w-full cursor-pointer flex-col overflow-hidden rounded-hold-wide border-2 text-center',
                    on ? 'border-accent bg-fill' : 'border-edge bg-card',
                  )}
                >
                  <Suspense fallback={<div className="aspect-[5/4] w-full lg:aspect-[16/9]" />}>
                    <StillFigure
                      stretch={figure}
                      pose={each.pose}
                      look={look}
                      className="aspect-[5/4] w-full lg:aspect-[16/9]"
                    />
                  </Suspense>
                  <span className="flex w-full flex-1 items-center justify-center gap-1 px-2 pt-1 pb-3 leading-tight font-bold">
                    {on && <Check aria-hidden className="size-5 shrink-0" />}
                    {each.word}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
      {filledIn && (
        <div className="relative pb-5">
          <div
            aria-hidden
            className={clsx('absolute inset-y-0 left-1/2 -translate-x-1/2', trunk)}
          />
          <Button
            name="That’s right, go on"
            Icon={ArrowDown}
            shape="wide"
            className="relative w-full"
            onClick={onGoOn}
          >
            That’s right, go on
          </Button>
        </div>
      )}
    </section>
  )
}
