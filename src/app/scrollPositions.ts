// A new screen opens at the top, and going back restores the place (docs/screens.md).

/** The place at each step of the history. */
const places = new Map<number, number>()
/** Where the screen that is coming, or has just come, still has to be scrolled to. */
let pendingTop: number | undefined
/** Whether that screen is in the page, so that no more than the scrolling is left. */
let shown = true
let stopTrying: (() => void) | undefined

/** For a new router, which starts without a past. */
export function forgetPlaces() {
  stopTrying?.()
  places.clear()
  pendingTop = undefined
}

/**
 * Called when the screen at `from` is about to go, while it is still in the page. The one that comes
 * gets the place of `to`, or the top without one.
 */
export function changePlace(from: number, to: number | undefined) {
  // One that had not reached its place yet keeps it: what it shows now is not where it was.
  places.set(from, pendingTop ?? window.scrollY)
  stopTrying?.()
  pendingTop = (to === undefined ? undefined : places.get(to)) ?? 0
  shown = false
}

/**
 * Called when the new screen is in the page. Its list may still be loading, so this keeps trying for
 * a moment, until the athlete touches the screen.
 */
export function scrollShownScreen() {
  const top = pendingTop
  if (shown || top === undefined) return
  shown = true
  const until = performance.now() + 1000
  const events = ['pointerdown', 'wheel', 'keydown']
  let timer: ReturnType<typeof setTimeout> | undefined
  const stop = () => {
    clearTimeout(timer)
    for (const event of events) window.removeEventListener(event, stop, true)
    pendingTop = undefined
  }
  const attempt = () => {
    if (window.scrollY !== top) window.scrollTo(0, top)
    // A browser may round to a part of a pixel.
    if (Math.abs(window.scrollY - top) >= 1 && performance.now() < until)
      timer = setTimeout(attempt, 16)
    else stop()
  }
  for (const event of events) window.addEventListener(event, stop, true)
  stopTrying = stop
  attempt()
}
