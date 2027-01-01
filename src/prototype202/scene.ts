// PROTOTYPE for ticket 202, throwaway. Drawn photos to fill the page with, as if of the athlete.
import { readPixels } from '../prototype194/ink.ts'
import type { Photo } from '../prototype194/photo.ts'
import type { Facing, Points } from '../prototype194/geometry.ts'

const W = 1200
const H = 900
const shirts = ['#9c3f4c', '#2f6f5e', '#d9b23c', '#4a5fa8', '#e7e3da', '#70407f']

export interface Scene {
  angle: number
  facing: Facing
  /** Head down on the floor. */
  down: boolean
  seed: number
}
export const ratio = H / W
const hipAt = (facing: Facing) => ({ x: facing === 'right' ? 460 : 740, y: 656 })
const unit = 1000 / W

export function scenePoints({ angle, facing }: Scene): Points {
  const hip = hipAt(facing)
  const a = (angle * Math.PI) / 180
  const side = facing === 'right' ? 1 : -1
  return {
    hip: { x: hip.x * unit, y: hip.y * unit },
    shoulder: {
      x: (hip.x + side * Math.cos(a) * 248) * unit,
      y: (hip.y - Math.sin(a) * 248) * unit,
    },
  }
}

/** A person from the side on a mat. */
export async function drawScene(scene: Scene): Promise<Photo> {
  const { angle, facing, down, seed } = scene
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')!
  const evening = seed % 3 === 2
  c.fillStyle = evening ? '#8d8494' : '#cfc8ba'
  c.fillRect(0, 0, W, 720)
  c.fillStyle = evening ? '#a9a0b0' : '#dfdacf'
  c.fillRect(70 + seed * 6, 90, 230, 330)
  c.fillStyle = evening ? '#2c2a44' : '#a9cbe0'
  c.fillRect(85 + seed * 6, 105, 200, 300)
  c.fillStyle = evening ? '#5f4a3c' : '#8a6a4c'
  c.fillRect(0, 720, W, 180)
  c.fillStyle = '#3f6f78'
  c.fillRect(90, 708, 1020, 20)
  const hip = hipAt(facing)
  c.translate(hip.x, hip.y)
  c.scale(facing === 'right' ? 1 : -1, 1)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const skin = '#c98f6b'
  const limb = (colour: string, width: number, ...points: [number, number][]) => {
    c.strokeStyle = colour
    c.lineWidth = width
    c.beginPath()
    points.forEach(([x, y]) => c.lineTo(x, y))
    c.stroke()
  }
  const a = (angle * Math.PI) / 180
  const shoulder: [number, number] = [Math.cos(a) * 248, -Math.sin(a) * 248]
  const middle: [number, number] = [
    Math.cos(a) * 130 - Math.sin(a) * 22,
    -Math.sin(a) * 130 - Math.cos(a) * 22,
  ]
  const head: [number, number] = down
    ? [shoulder[0] + Math.sqrt(Math.max(0, 118 ** 2 - (shoulder[1] - 2) ** 2)) + 12, 2]
    : [shoulder[0] + Math.cos(a - 0.35) * 104, shoulder[1] - Math.sin(a - 0.35) * 104]
  limb('#2f3b57', 88, [0, 0], [190, 12], [392, 24])
  limb(skin, 42, [392, 24], [418, -26])
  limb(shirts[seed % shirts.length]!, 100, [0, 0], middle, shoulder)
  limb(skin, 42, shoulder, head)
  c.fillStyle = skin
  c.beginPath()
  c.arc(head[0], head[1], 50, 0, 7)
  c.fill()
  c.fillStyle = '#3a2a22'
  c.beginPath()
  c.arc(head[0] - 8, head[1] - 12, 48, Math.PI * 0.85, Math.PI * 1.9)
  c.fill()
  limb(
    skin,
    36,
    shoulder,
    [shoulder[0] + 96, Math.min(26, shoulder[1] + 104)],
    [shoulder[0] + 172, 38],
  )
  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((made) => resolve(made!), 'image/jpeg', 0.8),
  )
  const url = URL.createObjectURL(blob)
  return { name: 'drawn', ratio, pixels: readPixels(canvas), urls: { 1600: url, 2048: url } }
}
