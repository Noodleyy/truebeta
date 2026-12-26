// PROTOTYPE for issue 23, never merged. The switcher.
import { useState } from 'react'
import {
  level,
  options,
  setMotion,
  styleName,
  styles,
  useMotionConfig,
  type Config,
} from '../ui/prototypeMotion.ts'

const names: Record<keyof Config, string> = {
  sheet: 'Sheets',
  press: 'Press on a button or card',
  rows: 'Press on a row in a list',
  set: 'A logged set',
  next: 'Next set or exercise',
  lists: 'List items and the Undo message',
  bounce: 'Bounce',
  speed: 'Speed',
  motion: 'Preview',
}

export function PrototypePanel() {
  const config = useMotionConfig()
  const [open, setOpen] = useState(false)
  const all = Object.keys(styles)
  const current = styleName(config)
  const step = (by: number) => {
    const next = all[(all.indexOf(current ?? 'Playful') + by + all.length) % all.length]
    setMotion(styles[next ?? 'Playful'] ?? {})
  }
  const button = 'min-h-9 rounded-full px-3'
  return (
    <div
      data-prototype-panel
      className="fixed top-[max(0.25rem,env(safe-area-inset-top))] left-1/2 z-50 max-h-[80dvh] w-max max-w-[calc(100vw-1rem)] -translate-x-1/2 overflow-y-auto rounded-3xl bg-text p-1 text-sm text-surface shadow-lg"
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
                    onClick={() => setMotion({ [name]: value })}
                    className="min-h-8 rounded-full border border-current px-3 aria-pressed:bg-surface aria-pressed:text-text"
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {level() === 'off' && (
            <p className="font-bold">Reduced motion: only the shade is left.</p>
          )}
        </div>
      )}
      <div className={open ? 'flex items-center' : 'flex items-center opacity-80'}>
        {open && (
          <button
            type="button"
            aria-label="Previous style"
            className={button}
            onClick={() => step(-1)}
          >
            ←
          </button>
        )}
        <button
          type="button"
          aria-expanded={open}
          className={`${button} font-bold`}
          onClick={() => setOpen(!open)}
        >
          {current ?? 'Own mix'}
        </button>
        {open && (
          <button type="button" aria-label="Next style" className={button} onClick={() => step(1)}>
            →
          </button>
        )}
      </div>
    </div>
  )
}
