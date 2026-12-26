import { paths } from '../domain-ui/routes.ts'
import type { Press } from '../domain-ui/screenHistory.ts'
import { sectionOf, sections } from './sections.ts'

// Which way a navigation goes (docs/screens.md). Pure, apart from the browser.

export type ScreenMove = 'forward' | 'back' | 'to-left' | 'to-right'

const tabs = sections.map((section) => section.to)

/** The tab that a screen is under. Settings, which has none of its own, opens from Home. */
function tabOf(path: string) {
  const section = sectionOf(path)
  return tabs.indexOf(section === paths.settings() ? paths.home() : section)
}

/** The movement from one screen to another, or none on the same path. */
export function screenMove({
  from,
  to,
  delta,
  pressed,
}: {
  from: string
  to: string
  /** How far it went through the history, when it did. */
  delta?: number
  pressed?: Press | undefined
}): ScreenMove | undefined {
  if (from === to) return undefined
  const tab = tabs.indexOf(to)
  // Between two tabs, or pressed in the tab bar from a screen of another tab.
  if (tab >= 0 && (tabs.includes(from) || (pressed === 'tab' && tabOf(from) !== tab)))
    return tab < tabOf(from) ? 'to-left' : 'to-right'
  if (delta !== undefined) return delta < 0 ? 'back' : 'forward'
  return pressed === 'back' || tab >= 0 ? 'back' : 'forward'
}
