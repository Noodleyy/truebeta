// PROTOTYPE for ticket 208, throwaway. Not part of the design.
import { useState } from 'react'
import { chooseMode, choosePalette, useMode, usePalette } from '../data/appearance.ts'
import {
  dumbbellWays,
  motions,
  optionsQuery,
  setOptions,
  styleKeys,
  styles,
  useOptions,
  type Style,
} from './options.ts'

const button = 'min-h-10 min-w-10 cursor-pointer rounded px-2 font-bold'

function Choices<T extends string>({
  name,
  choices,
  value,
  onChange,
}: {
  name: string
  choices: Record<T, string>
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={name}>
      <p className="font-bold">{name}</p>
      <div className="flex flex-wrap gap-1">
        {(Object.entries(choices) as [T, string][]).map(([key, word]) => (
          <button
            key={key}
            type="button"
            aria-pressed={value === key}
            className={`${button} border border-current ${value === key ? 'bg-surface text-text' : ''}`}
            onClick={() => onChange(key)}
          >
            {word}
          </button>
        ))}
      </div>
    </div>
  )
}

export function PrototypeBar() {
  'use no memo'
  const options = useOptions()
  const palette = usePalette()
  const mode = useMode()
  const [open, setOpen] = useState(false)
  const turn = (by: number) =>
    setOptions({
      figure:
        styleKeys[(styleKeys.indexOf(options.figure) + by + styleKeys.length) % styleKeys.length]!,
    })
  const names = Object.fromEntries(
    styleKeys.map((key) => [key, `${key} ${styles[key].name}`]),
  ) as Record<Style, string>
  return (
    <div data-prototype-bar className="sticky top-0 z-50 bg-text text-surface shadow-lg">
      <div className="mx-auto flex max-w-2xl items-center gap-1 px-2 text-sm">
        <button
          type="button"
          aria-label="Previous figure"
          className={button}
          onClick={() => turn(-1)}
        >
          ←
        </button>
        <button
          type="button"
          className={`${button} my-1 min-w-0 flex-1 truncate border-2 border-current`}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          ☰ {names[options.figure]} {open ? '▴' : '▾'}
        </button>
        <button type="button" aria-label="Next figure" className={button} onClick={() => turn(1)}>
          →
        </button>
      </div>
      {open && (
        <div className="mx-auto flex max-h-[80dvh] max-w-2xl flex-col gap-3 overflow-y-auto p-3 text-sm">
          <p>Prototype, test data only.</p>
          <p className="flex flex-wrap gap-4 font-bold underline">
            <a href={`/pancake${optionsQuery()}`}>Pancake page</a>
            <a href={`/pancake/figures${optionsQuery()}`}>Compare the figures</a>
            <a href={`/pancake/plan${optionsQuery()}`}>Making the plan</a>
          </p>
          <Choices
            name="The figure"
            choices={names}
            value={options.figure}
            onChange={(figure) => setOptions({ figure })}
          />
          <Choices
            name="Dumbbells in the tailor's pose"
            choices={dumbbellWays}
            value={options.dumbbells}
            onChange={(dumbbells) => setOptions({ dumbbells })}
          />
          <Choices
            name="Movement"
            choices={motions}
            value={options.motion}
            onChange={(motion) => setOptions({ motion })}
          />
          <Choices
            name="Palette"
            choices={{ sunset: 'Sunset', pastel: 'Pastel' }}
            value={palette}
            onChange={choosePalette}
          />
          <Choices
            name="Mode"
            choices={{ system: 'System', light: 'Light', dark: 'Dark' }}
            value={mode}
            onChange={chooseMode}
          />
        </div>
      )}
    </div>
  )
}
