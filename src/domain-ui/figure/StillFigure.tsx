import { useEffect, useRef } from 'react'
import { canDraw } from './canDraw.ts'
import type { answerPoses } from './poses.ts'

/**
 * A small picture of one pose, without muscles and more from the side, as on an answer of the two
 * questions. It is decoration: what it stands beside says the same in words.
 */
export function StillFigure({
  pose,
  className,
}: {
  pose: keyof typeof answerPoses
  className?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!canDraw()) return
    let stop: (() => void) | undefined
    let gone = false
    // three.js is loaded only when a figure shows. Without it, the words stand alone.
    import('./still.ts').then(
      ({ drawStill }) => {
        if (!gone) stop = drawStill(canvas.current!, pose)
      },
      () => {},
    )
    return () => {
      gone = true
      stop?.()
    }
  }, [pose])
  return <canvas ref={canvas} aria-hidden className={className} />
}
