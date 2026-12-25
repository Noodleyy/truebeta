import {
  cloneElement,
  useCallback,
  useState,
  type ComponentProps,
  type ReactElement,
  type Ref,
} from 'react'
import { Focusable, Tooltip, TooltipTrigger } from 'react-aria-components'

/*
 * What the athlete did last. The app and the browser move the focus too, such as to the Close button
 * of a dialog that opens, and a tooltip there would take the Escape that is meant for the dialog. So
 * a tooltip follows only a key that moves the focus, or a mouse that moves.
 */
let asksForName = false
const movingKeys = ['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']
document.addEventListener(
  'keydown',
  (event) => {
    if (event.key !== 'Shift') asksForName = movingKeys.includes(event.key)
  },
  true,
)
document.addEventListener('pointerdown', () => (asksForName = false), true)
document.addEventListener(
  'pointermove',
  (event) => {
    if (event.pointerType === 'mouse') asksForName = true
  },
  true,
)

/** Between the tooltip and its button, and the edge of the window. */
const gap = 6

/**
 * A button that shows only an icon, with its name in a tooltip: after a short delay under a mouse,
 * at once when the keyboard moves the focus to it, never on touch (docs/ui.md). Escape takes it away.
 */
export function Tooltipped({
  text,
  off = false,
  pressable = false,
  children,
}: {
  /** The accessible name of the button. */
  text: string
  /** While the button shows its word. It stays the same element. */
  off?: boolean
  /** A React Aria button, which takes part by itself. */
  pressable?: boolean
  children: ComponentProps<typeof Focusable>['children']
}) {
  const [button, setButton] = useState<Element | null>(null)
  // In the landmark of its button, where all content belongs. In a dialog above all: what is outside
  // a modal dialog is inert.
  const container = button?.closest('dialog, nav, main')
  const openTooltip = useCallback(
    (tooltip: HTMLDivElement | null) => {
      if (!tooltip || !button) return
      // Over everything, so that nothing it stands in cuts it off.
      tooltip.popover = 'manual'
      tooltip.showPopover?.()
      // React Aria stops the Escape that closes it, but a dialog would still close on it.
      const keepDialogOpen = (event: KeyboardEvent) => {
        if (event.key === 'Escape') event.preventDefault()
      }
      document.addEventListener('keydown', keepDialogOpen, true)
      placeAt(button, tooltip)
      return () => document.removeEventListener('keydown', keepDialogOpen, true)
    },
    [button],
  )
  const [open, setOpen] = useState(false)
  return (
    <TooltipTrigger
      delay={500}
      isDisabled={off}
      isOpen={open && !off}
      onOpenChange={(next) => setOpen(next && asksForName)}
    >
      {pressable ? (
        cloneElement(children as ReactElement<{ ref: Ref<Element> }>, { ref: setButton })
      ) : (
        <Focusable ref={setButton}>{children}</Focusable>
      )}
      {!off && (
        <Tooltip
          ref={openTooltip}
          {...(container && { UNSTABLE_portalContainer: container })}
          // Over everything, also a dialog that scrolls inside. The inverted colours of the floating
          // message. The browser's own looks of a popover are taken off.
          className="fixed! top-(--top)! right-auto! bottom-auto! left-(--left)! m-0 max-h-none! w-max max-w-64 overflow-visible rounded-hold-wide border-0 bg-text px-3 py-1 text-sm font-bold break-words text-surface forced-colors:border"
        >
          {text}
        </Tooltip>
      )}
    </TooltipTrigger>
  )
}

/**
 * Above the button, or below it without room there, and inside the window. React Aria's own place
 * is counted from the dialog a button is in, which is off in the top layer. It writes that to the
 * element itself, so this one has to win in the stylesheet.
 */
function placeAt(button: Element, tooltip: HTMLElement) {
  const { top, bottom, left, width } = button.getBoundingClientRect()
  const { offsetWidth: ownWidth, offsetHeight: height } = tooltip
  const above = top - gap - height
  const maxLeft = window.innerWidth - ownWidth - gap
  tooltip.style.setProperty('--top', `${above >= gap ? above : bottom + gap}px`)
  tooltip.style.setProperty(
    '--left',
    `${Math.max(gap, Math.min(left + (width - ownWidth) / 2, maxLeft))}px`,
  )
}
