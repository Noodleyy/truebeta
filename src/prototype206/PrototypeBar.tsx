// PROTOTYPE for ticket 206, throwaway. Not part of the design. Every choice starts afresh.
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { chooseMode, choosePalette, useMode, usePalette } from '../data/appearance.ts'
import { situation, situations, variant, variants, type Situation, type Variant } from './plan.ts'

const button = 'min-h-10 min-w-10 cursor-pointer rounded px-2 font-bold'
const go = (v: Variant, s: Situation, path = '/pancake/plan') =>
  location.assign(`${path}?${new URLSearchParams({ v, s })}`)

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
  const palette = usePalette()
  const mode = useMode()
  const [open, setOpen] = useState(false)
  const keys = Object.keys(variants) as Variant[]
  const next = (by: number) =>
    go(keys[(keys.indexOf(variant) + by + keys.length) % keys.length]!, situation)
  return (
    <div data-prototype-bar className="sticky top-0 z-50 bg-text text-surface shadow-lg">
      <div className="mx-auto flex max-w-2xl items-center gap-1 px-2 text-sm">
        <button
          type="button"
          className={button}
          aria-label="Previous version"
          onClick={() => next(-1)}
        >
          <ChevronLeft aria-hidden />
        </button>
        <button
          type="button"
          className={`${button} my-1 min-w-0 flex-1 truncate border-2 border-current`}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {variant}: {variants[variant]} · {situations[situation]} {open ? '▴' : '▾'}
        </button>
        <button type="button" className={button} aria-label="Next version" onClick={() => next(1)}>
          <ChevronRight aria-hidden />
        </button>
      </div>
      {open && (
        <div className="mx-auto flex max-h-[80dvh] max-w-2xl flex-col gap-3 overflow-y-auto p-3 text-sm">
          <p>Prototype, test data only. Five stretches have no i button yet.</p>
          <Choices
            name="Version"
            choices={variants}
            value={variant}
            onChange={(v) => go(v, situation)}
          />
          <Choices
            name="Situation"
            choices={situations}
            value={situation}
            onChange={(s) => go(variant, s, s === 'again' ? '/pancake' : undefined)}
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
