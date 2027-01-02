// What makes the figure move. It draws outside React, so that a movement costs no renders, and only
// while something moves: a figure that stands still costs nothing.
import { levelsOf } from './levels.ts'
import type { Figure } from './poses.ts'
import { blend, poseAt, startOf, type Pose } from './skeleton.ts'
import { createStage } from './stage.ts'

/** What the figure is asked to do: go round for ever from a step, or go to one pose and stay. */
export type Wish = { plays: true; from: number } | { plays: false; pose: Pose }

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
// Not `motionLevel()` of src/ui/motion.ts: the figure moves in the desktop layout too.
const lessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Puts the figure in `box`, or gives nothing back when the device cannot draw it. `onStep` says which
 * step it is in while it plays, and `onLost` that the device took the picture away.
 */
export function createPlayer(
  box: HTMLElement,
  figure: Figure,
  { onStep, onLost }: { onStep: (step: number) => void; onLost: () => void },
) {
  const canvas = document.createElement('canvas')
  canvas.className = 'block size-full touch-pan-y'
  canvas.setAttribute('aria-hidden', 'true')
  const stage = createStage(canvas)
  if (!stage) return undefined
  box.append(canvas)
  stage.readColours(box)

  let shown: Pose | undefined
  let wish: Wish | undefined
  /** The pose at the moment of a new wish, when that was, and how long it takes to arrive. */
  let from: { pose: Pose; at: number; takes: number } | undefined
  let played = 0
  let step = -1
  let turn = figure.view.turn
  let turnTo = turn
  let last = 0
  let frame = 0

  const draw = (time: number) => {
    frame = 0
    const passed = last ? Math.min(0.1, (time - last) / 1000) : 0
    last = time
    if (!wish) return
    let goal: Pose
    if (wish.plays) {
      // It waits for the figure to arrive at the step.
      if (!from) played += passed
      const moment = poseAt(figure.moments, played)
      goal = moment.pose
      if (moment.step !== step) {
        step = moment.step
        onStep(step)
      }
    } else goal = wish.pose
    if (from) {
      const t = Math.max(0, Math.min(1, (time - from.at) / from.takes))
      shown = blend(from.pose, goal, ease(t))
      if (t === 1) from = undefined
    } else shown = goal
    turn += (turnTo - turn) * (1 - Math.exp(-passed * 9))
    const turning = Math.abs(turnTo - turn) > 0.1
    if (!turning) turn = turnTo
    stage.draw(figure.scene(shown), levelsOf(figure.zones, shown), figure.view, turn, {
      width: canvas.clientWidth,
      height: canvas.clientHeight,
    })
    if (wish.plays || from || turning) frame = requestAnimationFrame(draw)
    else last = 0
  }
  const ask = () => {
    if (!frame) frame = requestAnimationFrame(draw)
  }

  const sizes = new ResizeObserver(ask)
  sizes.observe(canvas)
  // The mode "System" follows the phone, also while the sheet is open.
  const scheme = matchMedia('(prefers-color-scheme: dark)')
  const recolour = () => {
    stage.readColours(box)
    ask()
  }
  scheme.addEventListener('change', recolour)

  const turnBy = (by: number, soft: boolean) => {
    turnTo += by
    if (!soft || lessMotion()) turn = turnTo
    ask()
  }
  let dragged: number | undefined
  canvas.addEventListener('pointerdown', (event) => {
    dragged = event.clientX
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', (event) => {
    if (dragged === undefined) return
    turnBy((dragged - event.clientX) * 0.6, false)
    dragged = event.clientX
  })
  const drop = () => (dragged = undefined)
  canvas.addEventListener('pointerup', drop)
  canvas.addEventListener('pointercancel', drop)
  canvas.addEventListener('webglcontextlost', onLost)

  return {
    wish(next: Wish) {
      wish = next
      if (next.plays) {
        played = startOf(figure.moments, next.from)
        step = -1
      }
      from = undefined
      if (shown && !lessMotion()) {
        const goal = next.plays ? poseAt(figure.moments, played).pose : next.pose
        // A larger movement takes longer. The camera and the weight do not count as large.
        const way = Math.max(
          0,
          ...Object.entries(goal).map(([key, value]) => {
            const by = Math.abs(value - (shown![key] ?? value))
            return key === 'weight' ? by * 90 : by
          }),
        )
        from = {
          pose: shown,
          at: performance.now(),
          takes: way < 1 ? 1 : 500 + Math.min(900, way * 9),
        }
      }
      ask()
    },
    turnBy: (degrees: number) => turnBy(degrees, true),
    dispose() {
      cancelAnimationFrame(frame)
      sizes.disconnect()
      scheme.removeEventListener('change', recolour)
      canvas.removeEventListener('webglcontextlost', onLost)
      stage.dispose()
      canvas.remove()
    },
  }
}
export type Player = NonNullable<ReturnType<typeof createPlayer>>
