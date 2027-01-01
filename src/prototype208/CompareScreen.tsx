// PROTOTYPE for ticket 208, throwaway. The five figures beside each other, all in the same pose.
import { clsx } from 'clsx'
import { Check, Pause, Play, RotateCw } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { useMode, usePalette } from '../data/appearance.ts'
import { Screen } from '../domain-ui/Screen.tsx'
import { Button, IconButton } from '../ui/Button.tsx'
import { Legend } from './Explain.tsx'
import { startOf } from './figure.ts'
import { optionsQuery, setOptions, styleKeys, styles, useOptions } from './options.ts'
import type { Wish } from './StageD.tsx'
import { stretches, stretchWith } from './stretches.ts'

const LiveFigure = lazy(() => import('./StageD.tsx').then((all) => ({ default: all.LiveFigure })))
const nothing = () => undefined

export function CompareScreen() {
  'use no memo'
  const { figure, dumbbells } = useOptions()
  const look = `${usePalette()} ${useMode()} ${dumbbells}`
  const [id, setId] = useState('hang')
  const stretch = stretchWith(id)
  const [step, setStep] = useState(0)
  const [wish, setWish] = useState<Wish>({ plays: false, pose: stretch.stills[0]! })
  const [turns, setTurns] = useState(0)
  const show = (each: number, of = stretch) => {
    setStep(each)
    setWish({ plays: false, pose: of.stills[each]! })
  }
  return (
    <Screen title="Five figures" back={`/pancake${optionsQuery()}`}>
      <div className="sticky top-14 z-20 -mx-4 flex flex-col gap-2 bg-surface px-4 py-2">
        <label className="flex items-center gap-2">
          <span className="sr-only">Stretch</span>
          <select
            value={id}
            onChange={(event) => {
              setId(event.target.value)
              show(0, stretchWith(event.target.value))
            }}
            className="min-h-12 w-full rounded-hold-wide border-2 border-edge bg-card px-3 font-bold"
          >
            {stretches.map((each) => (
              <option key={each.id} value={each.id}>
                {each.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1">
          <span className="font-bold">Step</span>
          {stretch.steps.map((text, at) => (
            <button
              key={text}
              type="button"
              aria-pressed={!wish.plays && step === at}
              onClick={() => show(at)}
              className={clsx(
                'min-h-12 min-w-12 rounded-hold font-bold',
                !wish.plays && step === at ? 'bg-accent text-on-accent' : 'bg-fill',
              )}
            >
              {at + 1}
            </button>
          ))}
          <IconButton
            name={wish.plays ? 'Pause' : 'Play'}
            Icon={wish.plays ? Pause : Play}
            variant="quiet"
            onClick={() =>
              wish.plays
                ? show(step)
                : setWish({ plays: true, from: startOf(stretch.moments, step) })
            }
          />
          <IconButton
            name="Turn the figures"
            Icon={RotateCw}
            variant="quiet"
            onClick={() => setTurns(turns + 1)}
          />
        </div>
      </div>
      <Legend stretch={stretch} />
      <ul className="grid gap-4 lg:grid-cols-2">
        {styleKeys
          .filter((key) => key !== 'D')
          .map((key) => (
            <li
              key={key}
              className="overflow-hidden rounded-hold-wide border-2 border-edge bg-card"
            >
              <Suspense fallback={<div className="aspect-[320/220] w-full" />}>
                <LiveFigure
                  style={key}
                  stretch={stretch}
                  wish={wish}
                  turns={turns}
                  look={look}
                  onStep={key === '1' ? setStep : nothing}
                  className="block aspect-[320/220] w-full cursor-grab touch-pan-y bg-surface"
                />
              </Suspense>
              <div className="flex items-center gap-2 p-3 pl-4">
                <p className="min-w-0 flex-1">
                  <b>
                    {key}. {styles[key].name}
                  </b>
                  <span className="block text-sm">{styles[key].idea}</span>
                </p>
                <Button
                  name={`Use ${styles[key].name} everywhere`}
                  Icon={Check}
                  variant={figure === key ? 'primary' : 'secondary'}
                  className="px-3"
                  onClick={() => setOptions({ figure: key })}
                >
                  {figure === key ? 'In use' : 'Use'}
                </Button>
              </div>
            </li>
          ))}
      </ul>
    </Screen>
  )
}
