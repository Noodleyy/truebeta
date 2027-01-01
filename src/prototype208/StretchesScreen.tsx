// PROTOTYPE for ticket 208, throwaway. Every stretch that is drawn, at its deepest, to check them all.
import { lazy, Suspense } from 'react'
import { useMode, usePalette } from '../data/appearance.ts'
import { Screen } from '../domain-ui/Screen.tsx'
import { ExplainButton, Legend } from './Explain.tsx'
import { optionsQuery, useOptions } from './options.ts'
import { stretches } from './stretches.ts'

const StillFigure = lazy(() => import('./StageD.tsx').then((all) => ({ default: all.StillFigure })))

export function StretchesScreen() {
  const { dumbbells } = useOptions()
  const look = `${usePalette()} ${useMode()} ${dumbbells}`
  return (
    <Screen title="Every stretch" back={`/pancake${optionsQuery()}`}>
      <ul className="grid gap-4 lg:grid-cols-2">
        {stretches.map((stretch) => (
          <li
            key={stretch.id}
            className="overflow-hidden rounded-hold-wide border-2 border-edge bg-card"
          >
            <Suspense fallback={<div className="aspect-[320/220] w-full" />}>
              <StillFigure
                stretch={stretch}
                pose={stretch.stills[Math.min(2, stretch.stills.length - 2)]!}
                look={look}
                className="block aspect-[320/220] w-full bg-surface"
              />
            </Suspense>
            <div className="flex items-start gap-2 p-3 pl-4">
              <div className="min-w-0 flex-1 text-sm">
                <h2 className="text-base font-bold">{stretch.name}</h2>
                <Legend stretch={stretch} />
              </div>
              <ExplainButton name={stretch.name} />
            </div>
          </li>
        ))}
      </ul>
    </Screen>
  )
}
