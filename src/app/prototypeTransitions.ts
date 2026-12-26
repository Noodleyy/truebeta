// PROTOTYPE for issue 22, never merged. How should moving between screens and tabs look and feel?
// Switchable in the floating panel (PrototypePanel.tsx), on the app's real screens.
import { useSyncExternalStore } from 'react'
import type { createBrowserRouter } from 'react-router'

export const options = {
  screens: ['cover', 'shift', 'push', 'enter', 'none'],
  tabs: ['fade', 'slide', 'rise', 'none'],
  speed: ['200', '300', '450'],
  easing: ['standard', 'soft', 'spring'],
  gesture: ['skip ours', 'both'],
  back: ['goes back', 'as today'],
  data: ['wait', 'at once'],
  mark: ['slides', 'fades'],
} as const

export type Config = { [K in keyof typeof options]: (typeof options)[K][number] }

const start: Config = {
  screens: 'cover',
  tabs: 'fade',
  speed: '300',
  easing: 'standard',
  gesture: 'skip ours',
  back: 'goes back',
  data: 'wait',
  mark: 'slides',
}

const easings = {
  standard: 'cubic-bezier(0.2, 0, 0, 1)',
  soft: 'cubic-bezier(0.4, 0, 0.2, 1)',
  spring:
    'linear(0, 0.22 8%, 0.55 18%, 0.82 28%, 0.98 38%, 1.03 47%, 1.035 55%, 1.015 70%, 1.002 85%, 1)',
}

interface State {
  config: Config
  last: string
}

const key = 'prototype-22'
let state: State = {
  config: { ...start, ...(JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<Config>) },
  last: 'nothing yet',
}
const listeners = new Set<() => void>()
function change(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((listener) => listener())
}
export const usePrototype = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )

export function setConfig(next: Partial<Config>) {
  change({ config: { ...state.config, ...next } })
  localStorage.setItem(key, JSON.stringify(state.config))
  apply()
}

const html = document.documentElement
function apply() {
  const { config } = state
  html.dataset.screens = config.screens
  html.dataset.tabs = config.tabs
  html.dataset.mark = config.mark
  html.style.setProperty('--move-time', `${config.speed}ms`)
  html.style.setProperty('--move-ease', easings[config.easing])
}
apply()

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

type Move = 'forward' | 'back' | 'tab-left' | 'tab-right' | 'none'

const tabs = ['/', '/history', '/progress']

// What the browser said and what was pressed, for the navigation that follows.
let pop: { ua: boolean } | undefined
let pressed: 'tab' | 'back' | undefined

// Added before the router exists, so it runs before the router's own listener.
window.addEventListener('popstate', (event) => {
  pop = { ua: event.hasUAVisualTransition }
})

const readPaths = () =>
  JSON.parse(sessionStorage.getItem(key) ?? '{}') as Record<string, string | undefined>
const historyIndex = () => (history.state as { idx?: number } | null)?.idx ?? 0

document.addEventListener(
  'click',
  (event) => {
    const link = (event.target as Element).closest('a')
    pressed = undefined
    if (!link) return
    if (link.closest('nav[aria-label=Main]')) pressed = 'tab'
    if (link.getAttribute('aria-label') !== 'Back' && link.textContent !== 'Back') return
    pressed = 'back'
    // Really go back when the previous screen is where the button leads.
    const target = new URL(link.href).pathname
    if (state.config.back === 'goes back' && readPaths()[historyIndex() - 1] === target) {
      event.preventDefault()
      history.back()
    }
  },
  true,
)

function moveFor(from: string, to: string, delta: number): Move {
  if (from === to) return 'none'
  const [a, b] = [tabs.indexOf(from), tabs.indexOf(to)]
  if (b >= 0 && (a >= 0 || pressed === 'tab')) return b < a ? 'tab-left' : 'tab-right'
  if (pop) return delta < 0 ? 'back' : 'forward'
  return pressed === 'back' || b >= 0 ? 'back' : 'forward'
}

const scrolls = new Map<number, number>()

export function connect(router: ReturnType<typeof createBrowserRouter>) {
  // Every link and `navigate()` gets the option, without touching the call sites.
  const navigate = router.navigate.bind(router) as (...args: unknown[]) => Promise<void>
  router.navigate = (to: unknown, opts?: object) =>
    typeof to === 'number' ? navigate(to) : navigate(to, { ...opts, viewTransition: true })

  let path = router.state.location.pathname
  let index = historyIndex()
  let scrollY = 0
  history.scrollRestoration = 'manual'
  window.addEventListener('scroll', () => (scrollY = window.scrollY), { passive: true })
  sessionStorage.setItem(key, JSON.stringify({ ...readPaths(), [index]: path }))

  // Subscribed before RouterProvider, so this runs before it starts the transition.
  router.subscribe((next, details) => {
    const to = next.location.pathname
    if (next.navigation.state !== 'idle') return
    const nextIndex = historyIndex()
    const move = moveFor(path, to, nextIndex - index)
    const kind = move.startsWith('tab') ? 'tabs' : 'screens'
    const style = kind === 'tabs' ? state.config.tabs : state.config.screens
    const uaDidIt = pop?.ua === true && state.config.gesture === 'skip ours'
    const popped = pop
    const off = move === 'none' || style === 'none' || uaDidIt || reducedMotion()

    // The router hands one object to all subscribers.
    const mutable = details as { viewTransitionOpts?: unknown }
    if (off || style === 'enter') mutable.viewTransitionOpts = undefined
    else
      mutable.viewTransitionOpts ??= { currentLocation: next.location, nextLocation: next.location }

    if (move !== 'none') {
      scrolls.set(index, scrollY)
      const wanted = popped ? (scrolls.get(nextIndex) ?? 0) : 0
      html.dataset.move = move
      const text = `${move}${popped ? (popped.ua ? ', browser animated' : ', popped') : ''}${off ? ', ours off' : ''}`
      change({ last: text })
      afterRender(to, () => {
        restoreScroll(wanted)
        if (!off && style === 'enter') enterOnly(move)
      })
      if (!off) measure(text)
    }
    path = to
    index = nextIndex
    pop = undefined
    pressed = undefined
    sessionStorage.setItem(key, JSON.stringify({ ...readPaths(), [index]: path }))
  })
}

/** Set by the shell, in a layout effect: the new screen is in the page, not yet painted. */
let waiting: { path: string; run: () => void } | undefined
function afterRender(path: string, run: () => void) {
  waiting = { path, run }
}
export function rendered(path: string) {
  if (waiting?.path !== path) return
  const { run } = waiting
  waiting = undefined
  run()
}

/** The list may still be loading, so keep trying for a moment. */
function restoreScroll(top: number) {
  const until = performance.now() + 400
  const attempt = () => {
    window.scrollTo(0, top)
    if (Math.abs(window.scrollY - top) > 1 && performance.now() < until) setTimeout(attempt, 8)
  }
  attempt()
}

/** Plain CSS or WAAPI: the old screen is gone at once, only the new one moves. */
function enterOnly(move: Move) {
  const x = move === 'back' ? '-2.5rem' : '2.5rem'
  document
    .querySelector('main')
    ?.animate(
      { translate: [`${x} 0`, '0 0'], opacity: [0, 1] },
      { duration: Number(state.config.speed), easing: easings[state.config.easing] },
    )
}

// Holds the new picture until the screen has its data: screens render empty first, then read the
// database. Until nothing has changed for 24 ms, at most 150 ms.
if (typeof document.startViewTransition === 'function') {
  const original = document.startViewTransition.bind(document)
  document.startViewTransition = ((update: () => Promise<void> | void) =>
    original(async () => {
      await update()
      if (state.config.data === 'wait') await quiet()
    })) as typeof document.startViewTransition
}
function quiet() {
  return new Promise<void>((resolve) => {
    let timer = setTimeout(done, 24)
    const limit = setTimeout(done, 150)
    const observer = new MutationObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(done, 24)
    })
    observer.observe(document.body, { childList: true, subtree: true })
    function done() {
      clearTimeout(timer)
      clearTimeout(limit)
      observer.disconnect()
      resolve()
    }
  })
}

/** How long until the first frame, and the longest frame after that. */
function measure(text: string) {
  const began = performance.now()
  const frames: number[] = []
  const tick = (now: number) => {
    frames.push(now)
    if (now - began < Number(state.config.speed) + 200) requestAnimationFrame(tick)
    else {
      const gaps = frames.slice(1).map((each, place) => each - (frames[place] ?? each))
      // The first long gap is the wait for the new screen, while the page stands still.
      const wait = Math.max(...gaps.slice(0, 4))
      const longest = Math.max(...gaps.slice(gaps.indexOf(wait) + 1))
      change({
        last: `${text}. Start ${wait.toFixed(0)} ms, longest frame ${longest.toFixed(0)} ms`,
      })
    }
  }
  requestAnimationFrame(tick)
}
