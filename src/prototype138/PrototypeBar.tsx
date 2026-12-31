/* eslint-disable */
// PROTOTYPE for ticket 138, throwaway. Not part of the design.
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { rememberViews, setState, usePlans } from '../prototype136/state.ts'
import { partNames, setVariant, situations, useHints, variants, type Part } from './state.ts'

let asked = new URLSearchParams(location.search).get('go') ?? undefined
const takeAsked = () => {
  const key = asked
  asked = undefined
  return key
}

export function PrototypeBar() {
  'use no memo'
  const { variant } = useHints()
  const views = usePlans()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const part: Part = /^\/sessions\/[^/]+$/.test(pathname)
    ? 'log'
    : pathname.startsWith('/routines') || pathname === '/settings'
      ? 'set'
      : 'else'
  useEffect(() => {
    if (views) rememberViews(views)
  })
  useEffect(() => {
    if (pathname !== '/') setState({ message: undefined })
  }, [pathname])

  const letters = Object.keys(variants[part])
  const turn = (by: number) =>
    setVariant(
      part,
      letters[(letters.indexOf(variant[part]) + by + letters.length) % letters.length]!,
    )
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      // On the logging screen the arrow keys already choose a Set.
      if (part === 'log' || target.closest('input, textarea, select, [contenteditable], dialog'))
        return
      if (event.key === 'ArrowLeft') turn(-1)
      if (event.key === 'ArrowRight') turn(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const go = (key: string, replace = false) =>
    situations[key]!.go().then(({ to, state }) => {
      setOpen(false)
      window.scrollTo(0, 0)
      return navigate(to, { state, replace })
    })
  useEffect(() => {
    const key = takeAsked()
    if (key && situations[key]) void go(key, true)
  }, [])

  const button = 'min-h-10 min-w-10 cursor-pointer rounded px-2 font-bold'
  return (
    <div data-prototype-bar className="sticky top-0 z-50 bg-text text-surface shadow-lg">
      <div className="mx-auto flex max-w-2xl items-center gap-1 px-2 text-sm">
        <button
          type="button"
          aria-label="Previous variant"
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
          ☰ {partNames[part]} {variant[part]}: {variants[part][variant[part]]} {open ? '▴' : '▾'}
        </button>
        <button type="button" aria-label="Next variant" className={button} onClick={() => turn(1)}>
          →
        </button>
      </div>
      {open && (
        <div className="mx-auto flex max-h-[80dvh] max-w-2xl flex-col gap-3 overflow-y-auto p-3 text-sm">
          <p>
            Pick a situation, then compare the variants with ← and →. Each resets the test data.
          </p>
          {(Object.keys(partNames) as Part[]).map((each) => (
            <div key={each}>
              <p className="font-bold">{partNames[each]}</p>
              <div className="flex flex-wrap gap-1">
                {Object.keys(variants[each]).map((letter) => (
                  <button
                    key={letter}
                    type="button"
                    aria-pressed={variant[each] === letter}
                    className={`${button} border border-current ${variant[each] === letter ? 'bg-surface text-text' : ''}`}
                    onClick={() => setVariant(each, letter)}
                  >
                    {letter} {variants[each][letter]}
                  </button>
                ))}
              </div>
              <div className="flex flex-col items-start">
                {Object.entries(situations)
                  .filter(([, situation]) => situation.part === each)
                  .map(([key, { name }]) => (
                    <button
                      key={key}
                      type="button"
                      className={`${button} text-left underline`}
                      onClick={() => void go(key)}
                    >
                      {name}
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
