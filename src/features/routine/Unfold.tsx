import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { easings, motionLevel, pageSettled } from '../../ui/motion.ts'
import { roomFrames } from '../../ui/motionLists.ts'

/**
 * A card that comes and goes below a header (docs/ui.md, "Motion"). On a phone it spreads as a
 * circle from the button `from`, while it makes its room, and its rows come in one after the other.
 * From 1024 px it only fades. While it goes, nothing in it can get the focus.
 */
export function Unfold({
  open,
  from,
  children,
}: {
  open: boolean
  from: RefObject<HTMLElement | null>
  /** One element, whose children are the rows. It stays until it has gone. */
  children: ReactNode
}) {
  const [shown, setShown] = useState(open)
  if (open && !shown) setShown(true)
  const room = useRef<HTMLDivElement>(null)
  /** What moves it now. Nothing of it: it stands still. */
  const moving = useRef<Animation[]>([])
  /** Whether it can be seen: from when it starts to come until it has gone. */
  const seen = useRef(false)

  useLayoutEffect(() => {
    const box = room.current
    const card = box?.firstElementChild
    if (!box || !card) return
    const level = motionLevel()
    // Halfway the other way it goes on from where it is.
    const partway = moving.current.length > 0 && seen.current ? whereNow(box, card) : undefined
    // Rows that are still coming in go on: the way back is without them.
    const stop = (all = false) => {
      for (const each of moving.current) if (all || each.id !== 'unfold-row') each.cancel()
      moving.current = []
    }
    stop(level === 'off')
    const gone = () => {
      seen.current = false
      setShown(false)
    }
    if (level === 'off' || (!open && !seen.current)) {
      seen.current = open
      if (!open) gone()
      return
    }

    let current = true
    const run = (
      element: Element,
      id: string,
      frames: Keyframe[],
      duration: number,
      easing: string,
      options?: KeyframeAnimationOptions,
    ) =>
      moving.current.push(
        element.animate(frames, { id, duration, easing, fill: 'both', ...options }),
      )

    const move = () => {
      stop()
      seen.current = true
      const easing = open ? easings.calm : easings.leaving
      if (level === 'fade') {
        const start = partway?.opacity ?? (open ? '0' : '1')
        run(card, 'unfold-fade', [{ opacity: start }, { opacity: open ? 1 : 0 }], 150, easing)
      } else {
        const height = partway?.height ?? (open ? 0 : box.offsetHeight)
        const [now, full] = roomFrames(box, height)
        if (partway) now.marginBottom = partway.marginBottom
        const frames = open ? [now, full] : [now, roomFrames(box)[0]]
        run(box, 'unfold-room', frames, open ? 360 : 240, easing)

        const { none, whole } = circles(card, from.current)
        const start = partway?.clipPath ?? (open ? none : whole)
        const circle = [{ clipPath: start }, { clipPath: open ? whole : none }]
        run(card, 'unfold-circle', circle, open ? 420 : 240, easing)

        if (open && !partway) {
          // What only a screen reader meets is no row.
          const rows = [...card.children].filter((row) => row.getAttribute('role') !== 'status')
          rows.forEach((row, index) => {
            const frames = [
              { opacity: 0, translate: '0 0.75rem' },
              { opacity: 1, translate: '0 0' },
            ]
            // Leaves nothing behind once it is in.
            const later = { delay: 90 + index * 55, fill: 'backwards' } as const
            run(row, 'unfold-row', frames, 280, easing, later)
          })
        }
      }
      void Promise.all(moving.current.map((each) => each.finished)).then(
        () => {
          if (!current) return
          if (!open) return gone()
          stop()
        },
        // Cancelled by what came next.
        () => {},
      )
    }

    if (!open || partway) move()
    else {
      // Out of sight until the card has all it shows: its link is made after it is rendered.
      if (level === 'full') run(box, 'unfold-wait', [roomFrames(box)[0]], 0, 'linear')
      else run(card, 'unfold-wait', [{ opacity: 0 }], 0, 'linear')
      void pageSettled().then(() => {
        if (current) move()
      })
    }
    return () => {
      current = false
    }
  }, [open, shown, from])

  if (!shown) return null
  return (
    <div ref={room} inert={!open}>
      {children}
    </div>
  )
}

/** As it looks now, halfway a movement. */
function whereNow(box: Element, card: Element) {
  const { clipPath, opacity } = getComputedStyle(card)
  return {
    height: box.getBoundingClientRect().height,
    marginBottom: getComputedStyle(box).marginBottom,
    clipPath: clipPath === 'none' ? undefined : clipPath,
    opacity,
  }
}

/** Around the middle of the button: nothing, and just enough to show all of the card. */
function circles(card: Element, button: Element | null) {
  const at = card.getBoundingClientRect()
  const from = button?.getBoundingClientRect()
  const x = from ? from.x + from.width / 2 - at.x : at.width
  const y = from ? from.y + from.height / 2 - at.y : 0
  const far = Math.hypot(Math.max(x, at.width - x), Math.max(y, at.height - y))
  const circle = (radius: number) => `circle(${radius}px at ${x}px ${y}px)`
  return { none: circle(0), whole: circle(Math.ceil(far)) }
}
