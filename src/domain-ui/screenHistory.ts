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

export const notePress = (press: Press) => void (pressed = press)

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
export function useBackButton(to: string) {
  const navigate = useNavigate()
  return (event: MouseEvent) => {
    // Such as a click that opens it in a new tab.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return
    notePress('back')
    if (screens.get(historyIndex() - 1) !== to) return
    event.preventDefault()
    // A second click before the first has arrived would go back twice.
    if (goingBack) return
    goingBack = true
    void navigate(-1)
  }
}
