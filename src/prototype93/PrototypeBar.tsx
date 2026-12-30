/* eslint-disable */
// PROTOTYPE for ticket 93, throwaway. Not part of the design.
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { copyFriendLink, setState, situations, usePrototype, variants, type Part } from './state.ts'

const lettersOf = (part: Part) => Object.keys(variants[part])
const partNames: Record<Part, string> = {
  share: 'Sharing',
  motion: 'Animation of sharing D and E',
  receive: 'Receiving',
  paste: 'Paste a link',
}

/** For `?go=`: a link straight to a situation. */
const shortcuts: Record<string, string> = {
  edit: 'Edit a routine',
  some: 'Receive: I have some of it',
  twice: 'Receive: I have a “Pull day” too',
  visitor: 'Receive: never used TrueBeta',
  iphone: 'Receive: first time, on iPhone',
  expired: 'Link expired',
  damaged: 'Link damaged',
  newer: 'Link from a newer version',
}
let asked = shortcuts[new URLSearchParams(location.search).get('go') ?? '']

export function PrototypeBar() {
  const state = usePrototype()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [picked, setPicked] = useState<Part>()
  const natural: Part =
    pathname === '/shared'
      ? 'receive'
      : pathname === '/settings' || pathname === '/routines/new'
        ? 'paste'
        : 'share'
  const part = picked ?? natural
  useEffect(() => setPicked(undefined), [pathname])

  const turn = (by: number) => {
    const letters = lettersOf(part)
    const next = letters.indexOf(state[part]) + by + letters.length
    setState({ [part]: letters[next % letters.length]! })
  }
  const animated = /^\/routines\/(?!new)[^/]+$/.test(pathname) && 'DE'.includes(state.share)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const at = event.target as HTMLElement
      if (
        at.closest('input, textarea, [contenteditable], dialog') ||
        pathname.startsWith('/sessions')
      )
        return
      if (event.key === 'ArrowLeft') turn(-1)
      if (event.key === 'ArrowRight') turn(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (!asked) return
    const go = situations[asked]!
    asked = undefined
    setState({ ios: false })
    void go().then((to) => navigate(to, { replace: true }))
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
          ☰ MENU · {partNames[part]} {state[part]}: {variants[part][state[part]]}{' '}
          {open ? '▴' : '▾'}
        </button>
        <button type="button" aria-label="Next variant" className={button} onClick={() => turn(1)}>
          →
        </button>
      </div>
      {animated && !open && (
        <div className="mx-auto flex max-w-2xl items-center justify-center gap-1 px-2 pb-1 text-sm">
          <span>Animation</span>
          {lettersOf('motion').map((each) => (
            <button
              key={each}
              type="button"
              aria-label={`Animation ${each}: ${variants.motion[each]}`}
              aria-pressed={state.motion === each}
              className={`${button} border border-current ${state.motion === each ? 'bg-surface text-text' : ''}`}
              onClick={() => setState({ motion: each })}
            >
              {each}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={state.slow}
            className={`${button} border border-current ${state.slow ? 'bg-surface text-text' : ''}`}
            onClick={() => setState({ slow: !state.slow })}
          >
            Slow
          </button>
        </div>
      )}
      {open && (
        <div className="mx-auto flex max-h-[75dvh] max-w-2xl flex-col gap-3 overflow-y-auto p-3 text-sm">
          {(Object.keys(partNames) as Part[]).map((each) => (
            <div key={each}>
              <p className="font-bold">{partNames[each]}</p>
              <div className="flex flex-wrap gap-1">
                {lettersOf(each).map((letter) => (
                  <button
                    key={letter}
                    type="button"
                    aria-pressed={state[each] === letter}
                    className={`${button} border border-current ${state[each] === letter ? 'bg-surface text-text' : ''}`}
                    onClick={() => {
                      setPicked(each)
                      setState({ [each]: letter })
                    }}
                  >
                    {letter} {variants[each][letter]}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div>
            <p className="font-bold">Situations (each resets the test data)</p>
            <div className="flex flex-col items-start">
              {Object.entries(situations).map(([name, go]) => (
                <button
                  key={name}
                  type="button"
                  className={`${button} text-left underline`}
                  onClick={() => {
                    setState({ ios: false })
                    void go().then((to) => {
                      setOpen(false)
                      return navigate(to)
                    })
                  }}
                >
                  {name}
                </button>
              ))}
              <button
                type="button"
                className={`${button} text-left underline`}
                onClick={() => void copyFriendLink().then(() => setCopied(true))}
              >
                {copied ? 'Copied: now paste it in the app' : 'Copy a friend’s message, to paste'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
