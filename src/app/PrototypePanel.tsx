// PROTOTYPE for issue 22, never merged. The switcher.
import { useState } from 'react'
import {
  options,
  reducedMotion,
  setConfig,
  usePrototype,
  type Config,
} from './prototypeTransitions.ts'

const names: Record<keyof Config, string> = {
  screens: 'Screens',
  tabs: 'Tabs',
  speed: 'Speed (ms)',
  easing: 'Easing',
  mark: 'Tab mark',
  gesture: 'Back gesture',
  back: 'Back button',
  data: 'Data',
}

export function PrototypePanel() {
  const { config, last } = usePrototype()
  const [open, setOpen] = useState(false)
  const step = (by: number) => {
    const all = options.screens
    setConfig({
      screens: all[(all.indexOf(config.screens) + by + all.length) % all.length] ?? 'cover',
    })
  }
  const button = 'min-h-9 rounded-full px-3'
  return (
    <div
      data-prototype-panel
      className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-2 z-50 max-w-[calc(100vw-1rem)] rounded-3xl bg-text p-1 text-sm text-surface shadow-lg"
    >
      {open && (
        <div className="flex flex-col gap-2 p-2">
          {(Object.keys(names) as (keyof Config)[]).map((name) => (
            <div key={name} role="group" aria-label={names[name]}>
              <div className="text-xs opacity-80">{names[name]}</div>
              <div className="flex flex-wrap gap-1">
                {options[name].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={config[name] === value}
                    onClick={() => setConfig({ [name]: value })}
                    className="min-h-8 rounded-full border border-current px-3 aria-pressed:bg-surface aria-pressed:text-text"
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="text-xs">Last: {last}</p>
          {reducedMotion() && (
            <p className="font-bold">This device asks for reduced motion: all off.</p>
          )}
        </div>
      )}
      <div className="flex items-center">
        <button
          type="button"
          aria-label="Previous style"
          className={button}
          onClick={() => step(-1)}
        >
          ←
        </button>
        <button
          type="button"
          aria-expanded={open}
          className={`${button} font-bold`}
          onClick={() => setOpen(!open)}
        >
          {config.screens} · {config.speed}
        </button>
        <button type="button" aria-label="Next style" className={button} onClick={() => step(1)}>
          →
        </button>
      </div>
    </div>
  )
}
