import { NavigationType, type createBrowserRouter } from 'react-router'
import { arriveAt, forgetScreens, historyIndex } from '../ui/screenHistory.ts'
import { duringScreenChange, motionLevel, pageSettled, setMove } from '../ui/motion.ts'
import { screenMove, type ScreenMove } from './screenMove.ts'
import { changePlace, forgetPlaces } from './scrollPositions.ts'
import './screenTransitions.css'

// Every navigation to another path, from a link, from code or from the browser, gets a View
// Transition and a new scroll position here (docs/ui.md, "Motion").

type Router = ReturnType<typeof createBrowserRouter>
type ViewTransitionOptions = Parameters<Parameters<Router['subscribe']>[0]>[1]['viewTransitionOpts']

/** The navigation that the router is about to show as a View Transition. */
let pendingMove: { move: ScreenMove; animate: boolean } | undefined

/** Whether the browser has animated the last step through the history itself. */
let browserAnimated = false
// Added before any router, so that it runs before the router's own listener.
window.addEventListener('popstate', (event) => {
  browserAnimated = event.hasUAVisualTransition
})

/** Longer than Firefox on Android takes to fade its scrollbar away: 450 ms still, 300 ms fading. */
const scrollbarHiddenMs = 1500
let showScrollbarTimer: ReturnType<typeof setTimeout> | undefined

/**
 * Firefox on Android shows the scrollbar of the page whenever the height that can be scrolled
 * changes, also without any scrolling, so a new screen would make it flash (screenTransitions.css).
 */
function hideScrollbar() {
  const root = document.documentElement
  clearTimeout(showScrollbarTimer)
  root.dataset.newScreen = ''
  showScrollbarTimer = setTimeout(() => delete root.dataset.newScreen, scrollbarHiddenMs)
}

export function connectScreenTransitions(router: Router) {
  forgetScreens()
  forgetPlaces()
  window.history.scrollRestoration = 'manual'
  let shown = router.state.location
  let index = historyIndex()
  arriveAt(shown.pathname)

  /** Records a change of the router, and returns the transition to ask of RouterProvider for it. */
  const arrive = (state: Router['state']): ViewTransitionOptions => {
    if (state.navigation.state !== 'idle') return undefined
    const { location, historyAction } = state
    const nextIndex = historyIndex()
    const popped = historyAction === NavigationType.Pop
    const move = screenMove({
      from: shown.pathname,
      to: location.pathname,
      ...(popped && { delta: nextIndex - index }),
      pressed: arriveAt(location.pathname),
    })
    const currentLocation = shown
    const leftIndex = index
    shown = location
    index = nextIndex
    if (!move) return undefined
    // Before the new screen is in the page.
    hideScrollbar()
    // The old screen is still in the page.
    changePlace(leftIndex, popped ? nextIndex : undefined)
    // Without View Transitions the router would warn, and there is nothing to do.
    if (typeof document.startViewTransition !== 'function') return undefined
    pendingMove = { move, animate: !(popped && browserAnimated) && motionLevel() !== 'off' }
    return { currentLocation, nextLocation: location }
  }

  // Around the listener of RouterProvider, so that a router which nothing shows does none of this,
  // such as the second one that React makes in Strict Mode. The router itself asks for a transition
  // only where it was asked for at the call, and each subscriber gets options of its own.
  const subscribe = router.subscribe.bind(router)
  router.subscribe = (listener) =>
    subscribe((state, options) => {
      const viewTransitionOpts = arrive(state)
      listener(state, viewTransitionOpts ? { ...options, viewTransitionOpts } : options)
    })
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
    const change = pendingMove
    pendingMove = undefined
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
