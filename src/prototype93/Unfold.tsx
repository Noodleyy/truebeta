/* eslint-disable */
// PROTOTYPE for ticket 93, throwaway. Sharing that unfolds in the editor, with three animations.
import { X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Exercise } from '../data/exercises.ts'
import type { Routine } from '../data/routines.ts'
import { IconButton } from '../ui/Button.tsx'
import { cardClass } from '../ui/cardClass.ts'
import { easings, motionLevel } from '../ui/motion.ts'
import { ShareContent } from './Share.tsx'
import { usePrototype } from './state.ts'

const buttonSelector = '[data-share-button]'

/**
 * D pushes the editor down, E lies over it and grows out of the button. For comparing, the
 * animations also run from 1024 px, where the app itself only fades (docs/ui.md).
 */
export function ShareUnfold({
  open,
  over,
  onClose,
  ...content
}: {
  open: boolean
  over: boolean
  onClose: () => void
  routine: Routine
  exercises: Exercise[]
  dirty: boolean
  onSave: () => void
}) {
  const { motion, slow } = usePrototype()
  // It stays until it has gone.
  const [shown, setShown] = useState(open)
  if (open && !shown) setShown(true)
  const room = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const box = room.current
    const card = panel.current
    if (!box || !card) return
    if (motionLevel() === 'off') {
      if (!open) setShown(false)
      return
    }
    const pace = slow ? 4 : 1
    const running: Animation[] = []
    const run = (
      element: Element,
      frames: Keyframe[],
      duration: number,
      easing: string,
      delay = 0,
    ) => {
      const animation = element.animate(open ? frames : [...frames].reverse(), {
        duration: duration * pace,
        delay: delay * pace,
        easing,
        fill: 'both',
      })
      running.push(animation)
      return animation
    }
    // Where the button is, seen from the card: what grows, grows from there.
    const from = document.querySelector(buttonSelector)?.getBoundingClientRect()
    const at = card.getBoundingClientRect()
    const x = from ? from.x + from.width / 2 - at.x : at.width
    const y = from ? from.y + from.height / 2 - at.y : 0
    card.style.transformOrigin = `${x}px ${y}px`
    const far = Math.hypot(Math.max(x, at.width - x), at.height - y)

    const calm = open ? easings.calm : easings.leaving
    const spring = open ? easings.spring : easings.leaving
    const height = box.scrollHeight
    const makeRoom = (duration: number, easing: string) => {
      if (!over) run(box, [{ height: '0px' }, { height: `${height}px` }], duration, easing)
    }
    if (motion === '1') {
      makeRoom(open ? 280 : 200, calm)
      run(
        card,
        [
          { opacity: 0, translate: '0 -0.75rem' },
          { opacity: 1, translate: '0 0' },
        ],
        open ? 280 : 180,
        calm,
      )
    } else if (motion === '2') {
      makeRoom(open ? 480 : 200, spring)
      run(card, [{ scale: 0.6 }, { scale: 1 }], open ? 480 : 200, spring)
      run(card, [{ opacity: 0 }, { opacity: 1 }], 150, 'linear', open ? 0 : 50)
    } else {
      makeRoom(open ? 360 : 240, calm)
      run(
        card,
        [
          { clipPath: `circle(0px at ${x}px ${y}px)` },
          { clipPath: `circle(${far + 40}px at ${x}px ${y}px)` },
        ],
        open ? 420 : 240,
        calm,
      )
      if (open)
        [...card.children].forEach((row, i) =>
          run(
            row,
            [
              { opacity: 0, translate: '0 0.75rem' },
              { opacity: 1, translate: '0 0' },
            ],
            280,
            easings.calm,
            90 + i * 55,
          ),
        )
    }
    // Nothing of it shows below the room it has, while that grows.
    if (!over) box.style.overflowY = 'clip'
    let current = true
    void Promise.all(running.map((each) => each.finished)).then(
      () => {
        if (!current) return
        box.style.overflowY = ''
        if (open) for (const each of running) each.cancel()
        else setShown(false)
      },
      () => {},
    )
    return () => {
      current = false
      for (const each of running) each.cancel()
    }
    // Only opening and closing play, not switching the animation.
  }, [open, shown])

  useEffect(() => {
    if (!open) return
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      onClose()
      document.querySelector<HTMLElement>(buttonSelector)?.focus()
    }
    const outside = (event: PointerEvent) => {
      const target = event.target as Element
      if (
        over &&
        !panel.current?.contains(target) &&
        !target.closest(`${buttonSelector}, [data-prototype-bar]`)
      )
        onClose()
    }
    window.addEventListener('keydown', close)
    window.addEventListener('pointerdown', outside)
    return () => {
      window.removeEventListener('keydown', close)
      window.removeEventListener('pointerdown', outside)
    }
  })

  if (!shown) return null
  return (
    // Takes back the gap of the column, so that nothing jumps when it comes or goes.
    <div ref={room} inert={!open} className={over ? 'relative z-20 -mt-4 h-0' : '-mt-4'}>
      <div className={over ? 'absolute top-2 right-0 w-full max-w-sm' : 'pt-4'}>
        <section
          ref={panel}
          aria-label="Share routine"
          className={cardClass(
            'card',
            `flex flex-col gap-3 p-4 ${over ? 'border-2 border-edge shadow-2xl' : ''}`,
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Share this routine</h2>
            {over && (
              <IconButton
                name="Close"
                Icon={X}
                variant="quiet"
                className="-my-2"
                onClick={onClose}
              />
            )}
          </div>
          <ShareContent {...content} />
        </section>
      </div>
    </div>
  )
}
