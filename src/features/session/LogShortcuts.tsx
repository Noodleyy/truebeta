import { useEffect } from 'react'
import type { ShortcutTarget } from './shortcutTarget.ts'

/**
 * The keys of the logging screen (docs/screens.md), for as long as it is rendered. They work with
 * the focus nowhere or on what carries `data-shortcuts`: on anything else a key does what it always
 * does.
 */
export function LogShortcuts({
  onStep,
  onSet,
  onLog,
}: {
  /** The number, 1 up or down. */
  onStep: (by: 1 | -1) => void
  /** The previous or next Set. */
  onSet: (by: 1 | -1, fromSet: boolean) => void
  onLog: () => void
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return
      // A sheet, or the Hold timer.
      if (document.querySelector('dialog[open]')) return
      const target = event.target as HTMLElement
      // The content has the focus after "Skip to content": no control has it then either.
      const nowhere = target === document.body || target.tagName === 'MAIN'
      const on = target.dataset.shortcuts as ShortcutTarget | undefined
      if (!nowhere && !on) return

      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault()
        onStep(event.key === 'ArrowUp' ? 1 : -1)
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        // In the number field they move the text cursor.
        if (on === 'number') return
        event.preventDefault()
        onSet(event.key === 'ArrowRight' ? 1 : -1, on === 'set')
      } else if (event.key === 'Enter') {
        // Another Set than the selected one is selected by its own click.
        const selects = on === 'set' && target.getAttribute('aria-current') !== 'true'
        if (selects && !event.repeat) return
        // Also keeps the form and the button from logging by themselves, again and again.
        event.preventDefault()
        if (!event.repeat) onLog()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })
  return null
}
