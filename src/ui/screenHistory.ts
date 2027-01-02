import type { MouseEvent } from 'react'
import { useNavigate } from 'react-router'

// What the app knows of the screens it has been on, and of what was pressed to leave one. Here, so
// that the Back button of `Screen` can ask it (docs/screens.md).

/** A press that says which way the next navigation goes. */
export type Press = 'tab' | 'back'

/** The path at each place in the history. Not kept over a reload. */
const screens = new Map<number, string>()
let pressed: Press | undefined
let goingBack = false

/** The place of the current screen in the history, which the router counts. */
export const historyIndex = () => (window.history.state as { idx?: number } | null)?.idx ?? 0

/** A click that goes there in this tab, not such as one that opens a new one. */
const isPlain = (event: MouseEvent) =>
  event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)

/**
 * For a write that ends on another screen: ask before it starts, and again after it. An athlete who
 * moved on meanwhile stays where they went.
 */
export function rememberScreen() {
  const path = window.location.pathname
  return () => window.location.pathname === path
}

/** For a click that leaves the screen. */
export function notePress(press: Press, event: MouseEvent) {
  if (isPlain(event)) pressed = press
}

/** For a new router, which starts without a past. */
export function forgetScreens() {
  screens.clear()
  pressed = undefined
  goingBack = false
}

/** Records the screen that the router is on, and returns the press that led there. */
export function arriveAt(path: string) {
  screens.set(historyIndex(), path)
  const press = pressed
  pressed = undefined
  goingBack = false
  return press
}

/**
 * The click of the Back button that leads to `to`: really back when the screen before is that one.
 * Otherwise the link does its work.
 */
export function useBackButton(to: string | undefined) {
  const navigate = useNavigate()
  return (event: MouseEvent) => {
    if (!isPlain(event)) return
    notePress('back', event)
    if (screens.get(historyIndex() - 1) !== to) return
    event.preventDefault()
    // A second click before the first has arrived would go back twice.
    if (goingBack) return
    goingBack = true
    void navigate(-1)
  }
}
