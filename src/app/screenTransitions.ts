import { NavigationType, type createBrowserRouter } from 'react-router'
import { arriveAt, forgetScreens, historyIndex } from '../domain-ui/screenHistory.ts'
import { duringScreenChange, motionLevel, pageSettled, setMove } from '../ui/motion.ts'
import { screenMove, type ScreenMove } from './screenMove.ts'
import './screenTransitions.css'

// Every navigation to another path, from a link, from code or from the browser, gets a View
// Transition and a new scroll position here (docs/ui.md, "Motion").

type Router = ReturnType<typeof createBrowserRouter>

/** The navigation that the router is about to show as a View Transition. */
let next: { move: ScreenMove; animate: boolean } | undefined

/** Whether the browser has animated the last step through the history itself. */
let browserAnimated = false
// Added before any router, so that it runs before the router's own listener.
window.addEventListener('popstate', (event) => {
  browserAnimated = event.hasUAVisualTransition
})

export function connectScreenTransitions(router: Router) {
  forgetScreens()
  window.history.scrollRestoration = 'manual'
  const scrolls = new Map<number, number>()
  let { pathname } = router.state.location
  let index = historyIndex()
  arriveAt(pathname)
  let viewTransition: Parameters<Parameters<Router['subscribe']>[0]>[1]['viewTransitionOpts']

  const subscribe = router.subscribe.bind(router)
  // Subscribed before RouterProvider, so this runs first for every change.
  subscribe((state) => {
    viewTransition = undefined
    if (state.navigation.state !== 'idle') return
    const { location, historyAction } = state
    const nextIndex = historyIndex()
    const popped = historyAction === NavigationType.Pop
    const move = screenMove({
      from: pathname,
      to: location.pathname,
      ...(popped && { delta: nextIndex - index }),
      pressed: arriveAt(location.pathname),
    })
    if (move) {
      // The old screen is still in the page.
      scrolls.set(index, window.scrollY)
      scrollWhenShown(popped ? (scrolls.get(nextIndex) ?? 0) : 0)
      // Without View Transitions the router would warn, and there is nothing to do.
      if (typeof document.startViewTransition === 'function') {
        next = { move, animate: !(popped && browserAnimated) && motionLevel() !== 'off' }
        viewTransition = { currentLocation: router.state.location, nextLocation: location }
      }
    }
    pathname = location.pathname
    index = nextIndex
  })
  // The router animates only what was asked to at the call, and what it has seen before. Each
  // subscriber gets options of its own, so they are added on the way to the others.
  router.subscribe = (listener) =>
    subscribe((state, options) =>
      listener(
        state,
        viewTransition ? { ...options, viewTransitionOpts: viewTransition } : options,
      ),
    )
  wrapViewTransitions()
}

let wrapped = false

/**
 * The router asks for a transition for every change of screen, also for one that must not move.
 * Taking that away would leave a running one waiting, so it is turned into a plain change here.
 * `transitionWithin` took its own function before this, so changes within a screen stay as they are.
 */
function wrapViewTransitions() {
  if (wrapped || typeof document.startViewTransition !== 'function') return
  wrapped = true
  const start = document.startViewTransition.bind(document)

  document.startViewTransition = (update) => {
    const change = next
    next = undefined
    if (!change || typeof update !== 'function') return start(update)
    // The new picture is held, and the change counts as running, until the screen has its data.
    const show = async () => {
      await update()
      await pageSettled()
    }
    // A failure is the router's to report: it gets the promises that reject.
    const ignore = () => {}
    if (!change.animate) {
      const done = duringScreenChange(show)
      done.catch(ignore)
      return {
        ready: done,
        finished: done,
        updateCallbackDone: done,
        skipTransition: ignore,
        types: new Set<string>(),
      }
    }
    const clear = setMove(change.move)
    const transition = start(show)
    // Until the movement has ended, also when it was skipped or failed.
    duringScreenChange(() => transition.finished)
      .finally(clear)
      .catch(ignore)
    return transition
  }
}

/** Where the screen that is coming is to be scrolled to. */
let wanted: number | undefined
let stopScrolling: (() => void) | undefined

function scrollWhenShown(top: number) {
  stopScrolling?.()
  wanted = top
}

/**
 * Called when the new screen is in the page. Its list may still be loading, so this keeps trying for
 * a moment, until the athlete touches the screen.
 */
export function scrollShownScreen() {
  const top = wanted
  wanted = undefined
  if (top === undefined) return
  const until = performance.now() + 1000
  const events = ['pointerdown', 'wheel', 'keydown']
  let timer: ReturnType<typeof setTimeout> | undefined
  const stop = () => {
    clearTimeout(timer)
    for (const event of events) window.removeEventListener(event, stop, true)
  }
  const attempt = () => {
    if (window.scrollY !== top) window.scrollTo(0, top)
    // A browser may round to a part of a pixel.
    if (Math.abs(window.scrollY - top) >= 1 && performance.now() < until)
      timer = setTimeout(attempt, 16)
    else stop()
  }
  for (const event of events) window.addEventListener(event, stop, true)
  stopScrolling = stop
  attempt()
}
