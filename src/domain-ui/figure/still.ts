// Still pictures of single poses. A browser keeps only a few WebGL canvases alive, so all of them
// come from one, which is given back when the last picture goes.
import { answerPoses } from './poses.ts'
import { createStage } from './stage.ts'

let shared:
  { canvas: HTMLCanvasElement; stage: NonNullable<ReturnType<typeof createStage>> } | undefined
let pictures = 0

/** Keeps a picture of the pose on `canvas`, without muscles. Returns how to stop. */
export function drawStill(canvas: HTMLCanvasElement, answer: keyof typeof answerPoses) {
  const { scene, view, pose } = answerPoses[answer]
  const draw = () => {
    const size = { width: canvas.clientWidth, height: canvas.clientHeight }
    const target = size.width > 0 && canvas.getContext('2d')
    if (!target) return
    if (!shared) {
      const source = document.createElement('canvas')
      const stage = createStage(source)
      if (!stage) return
      shared = { canvas: source, stage }
    }
    shared.stage.readColours(canvas.parentElement!)
    shared.stage.draw(scene(pose), {}, view, view.turn, size)
    canvas.width = shared.canvas.width
    canvas.height = shared.canvas.height
    target.drawImage(shared.canvas, 0, 0)
  }
  const sizes = new ResizeObserver(draw)
  sizes.observe(canvas)
  const scheme = matchMedia('(prefers-color-scheme: dark)')
  scheme.addEventListener('change', draw)
  pictures++
  return () => {
    sizes.disconnect()
    scheme.removeEventListener('change', draw)
    if (--pictures > 0) return
    shared?.stage.dispose()
    shared = undefined
  }
}
