import { desktopQuery } from './useDesktop.ts'

// What every animation shares (docs/ui.md, "Motion"). The CSS half is motion.css.

/**
 * How much may move: everything on a phone (`full`), short fades from 1024 px (`fade`), nothing
 * with reduced motion or in a browser that cannot do it (`off`).
 */
type MotionLevel = 'full' | 'fade' | 'off'

const reducedQuery = '(prefers-reduced-motion: reduce)'

/** For what moves at every width, such as the figure of a stretch, which has no level `fade`. */
export const reducesMotion = () => window.matchMedia?.(reducedQuery).matches === true

/**
 * The level now. Ask it right before `element.animate()`, and keep no copy. In CSS it is
 * `data-motion` on `<html>`.
 */
export function motionLevel(): MotionLevel {
  const able =
    typeof window.matchMedia === 'function' &&
    typeof Element.prototype.animate === 'function' &&
    // Web Animations throw on an easing they do not know.
    globalThis.CSS?.supports?.('animation-timing-function', 'linear(0, 1)') === true
  if (!able || window.matchMedia(reducedQuery).matches) return 'off'
  return window.matchMedia(desktopQuery).matches ? 'fade' : 'full'
}

/** Keeps `data-motion` on `<html>` at the level. Called once, when the app starts. */
export function followMotionLevel() {
  const apply = () => void (document.documentElement.dataset.motion = motionLevel())
  apply()
  for (const query of [reducedQuery, desktopQuery])
    window.matchMedia?.(query).addEventListener?.('change', apply)
}

/** A damped spring as CSS `linear()`, which goes about 5% past its end. */
function spring() {
  const decay = 5.5
  const damping = 0.7
  const speed = (decay / damping) * Math.sqrt(1 - damping ** 2)
  const points = Array.from({ length: 41 }, (_, index) => {
    if (index === 40) return '1'
    const t = index / 40
    const remaining =
      Math.exp(-decay * t) * (Math.cos(speed * t) + (decay / speed) * Math.sin(speed * t))
    // As a number, so without trailing zeros: the way Prettier writes it in motion.css.
    return String(Number((1 - remaining).toFixed(4)))
  })
  return `linear(${points.join(', ')})`
}

/** For Web Animations. In CSS: `var(--ease-calm)`, `var(--ease-leaving)` and `var(--ease-spring)`. */
export const easings = {
  /** Large things, and all that must not bounce. */
  calm: 'cubic-bezier(0.2, 0, 0, 1)',
  /** What goes off the screen. */
  leaving: 'cubic-bezier(0.3, 0, 0.8, 0.15)',
  /** Small things and sheets, never a whole screen. */
  spring: spring(),
}

let screenChanges = 0

/**
 * Makes a change of screen, and marks it as running until the promise of `change` settles. For the
 * router's transitions only: a change within a screen is no screen change.
 */
export async function duringScreenChange<T>(change: () => T | Promise<T>): Promise<T> {
  screenChanges += 1
  try {
    return await change()
  } finally {
    screenChanges -= 1
  }
}

/** Whether what comes or goes now does so with its screen, and so must not animate by itself. */
export const isScreenChanging = () => screenChanges > 0

let lastMove: symbol | undefined

/**
 * Names the View Transition that is about to start, as `data-move` on `<html>`, so that CSS can
 * give it its movement. motion.css has `to-left` and `to-right`; a feature adds its own names.
 * Call what it returns when the transition has finished: that leaves the name of a later one alone.
 */
export function setMove(move: string) {
  const own = Symbol(move)
  lastMove = own
  document.documentElement.dataset.move = move
  return () => {
    if (lastMove === own) delete document.documentElement.dataset.move
  }
}

/**
 * Resolves when nothing was added to or removed from the page for 24 ms, after 150 ms at most.
 * Screens render first and then read the database, so this holds the picture of the new state.
 */
export function pageSettled() {
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(quiet)
      clearTimeout(limit)
      observer.disconnect()
      resolve()
    }
    let quiet = setTimeout(done, 24)
    const limit = setTimeout(done, 150)
    const observer = new MutationObserver(() => {
      clearTimeout(quiet)
      quiet = setTimeout(done, 24)
    })
    observer.observe(document.body, { childList: true, subtree: true })
  })
}

// Taken now: the screen transitions put a function of their own in its place, which is for the
// transitions of the router only.
const startViewTransition = document.startViewTransition?.bind(document)

/**
 * Makes a change within a screen as a View Transition with the name `move` (see `setMove`).
 * `change` may take a moment, such as storing something. Resolves when the change is made, not when
 * the movement ends (with a movement up to 150 ms later, see `pageSettled`), and rejects when
 * `change` fails. Not for a change that navigates.
 */
export async function transitionWithin(move: string, change: () => void | Promise<void>) {
  if (!startViewTransition || motionLevel() === 'off') return change()
  const clear = setMove(move)
  const { ready, finished, updateCallbackDone } = startViewTransition(async () => {
    await change()
    await pageSettled()
  })
  // Rejects when the movement is skipped, for example by the next one. The change is made then too.
  ready.catch(() => {})
  finished.then(clear, clear)
  await updateCallbackDone
}
