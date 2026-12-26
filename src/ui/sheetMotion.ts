import { useLayoutEffect, useRef, type RefObject, type SyntheticEvent } from 'react'
import { isScreenChanging, motionLevel } from './motion.ts'
import './sheetMotion.css'

// How a sheet and the Hold timer come and go (docs/ui.md, "Motion"). The movements themselves are
// in sheetMotion.css.

/** `sheet` slides, from 1024 px it fades. `tap`, the whole screen, only fades. */
type Kind = 'sheet' | 'tap'

/** Once what runs on it has ended, or was taken off, as by a change to reduced motion. */
const movementsOver = (element: Element) =>
  Promise.allSettled(element.getAnimations().map(({ finished }) => finished))

/** Right after `showModal()`. */
export function enter(dialog: HTMLDialogElement, kind: Kind) {
  if (motionLevel() === 'off' || isScreenChanging()) return
  dialog.dataset.enter = kind
  // Or a change of the level while it is open would start it again.
  void movementsOver(dialog).then(() => {
    // Not while another one runs: Strict Mode closes and opens again, which starts it anew.
    if (dialog.getAnimations().length === 0) delete dialog.dataset.enter
  })
}

/**
 * React takes a closed dialog out of the page at once, so a copy of it leaves. Call it before that,
 * while the dialog still has what was typed and its place of scrolling. Returns the copy.
 */
function leave(dialog: HTMLDialogElement, kind: Kind) {
  if (motionLevel() === 'off' || isScreenChanging()) return
  const originals = [dialog, ...dialog.querySelectorAll('*')]
  const copy = dialog.cloneNode(true) as HTMLDialogElement
  const copies = [copy, ...copy.querySelectorAll('*')]
  const scrolled: [Element, number, number][] = []

  originals.forEach((original, index) => {
    const each = copies[index]!
    if (original.scrollTop || original.scrollLeft)
      scrolled.push([each, original.scrollLeft, original.scrollTop])
    // Before the names go, so that no radio of the copy unchecks another.
    for (const name of ['id', 'name', 'autofocus']) each.removeAttribute(name)
    // What was typed or chosen is not all in the attributes.
    if (original instanceof HTMLInputElement && original.type !== 'file') {
      const input = each as HTMLInputElement
      input.value = original.value
      input.checked = original.checked
    } else if (original instanceof HTMLTextAreaElement || original instanceof HTMLSelectElement)
      (each as HTMLTextAreaElement).value = original.value
  })

  // The Routine colour and the like come from around the dialog.
  for (const attribute of ['data-routine-colour', 'data-trio']) {
    const value = dialog.closest(`[${attribute}]`)?.getAttribute(attribute)
    if (value != null) copy.setAttribute(attribute, value)
  }
  copy.removeAttribute('open')
  copy.removeAttribute('data-enter')
  copy.removeAttribute('aria-label')
  copy.removeAttribute('aria-labelledby')
  copy.setAttribute('aria-hidden', 'true')
  copy.inert = true
  copy.dataset.leaving = kind
  // From where it is, when it closes while still coming in.
  const { translate } = getComputedStyle(dialog)
  if (translate !== 'none') copy.style.translate = translate

  // In the top layer, without keeping anything from the app. Now, so that a sheet which opens in the
  // same step comes over it.
  copy.popover = 'manual'
  document.body.append(copy)
  copy.showPopover()
  for (const [element, left, top] of scrolled) element.scrollTo(left, top)
  void movementsOver(copy).then(() => copy.remove())
  return copy
}

/** Lets the dialog in `ref` leave as a copy, when what renders it goes. */
export function useLeaving(ref: RefObject<HTMLDialogElement | null>, kind: Kind) {
  const copy = useRef<HTMLDialogElement>(undefined)
  useLayoutEffect(() => {
    // Set up again at once: it did not close (Strict Mode).
    copy.current?.remove()
    return () => {
      // Read now: a sheet can have made way for the panel and back since it was first rendered.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      const dialog = ref.current
      if (dialog) copy.current = leave(dialog, kind)
    }
  }, [ref, kind])
}

/**
 * For `onCancel`: Escape and Android's back would hide the dialog before its copy can be made, so
 * they close it the way a button does.
 */
export function closeOnCancel(event: SyntheticEvent<HTMLDialogElement>, close: () => void) {
  // A file input inside tells of its own cancel. One that cannot be prevented ends in `onClose`.
  if (event.target !== event.currentTarget || !event.cancelable) return
  event.preventDefault()
  close()
}
