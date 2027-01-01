/* eslint-disable */
// PROTOTYPE for ticket 194, throwaway. Nothing is stored but the text of the phone test.
import { log } from './phoneTest.ts'

export interface Photo {
  name: string
  /** height / width */
  ratio: number
  /** By longest side. */
  urls: Record<1600 | 2048, string>
  /** Only for a drawing: the angle it was drawn at. */
  drawnAt?: number
}

async function shrink(source: ImageBitmap | HTMLCanvasElement, longest: number) {
  const scale = Math.min(1, longest / Math.max(source.width, source.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(source.width * scale)
  canvas.height = Math.round(source.height * scale)
  const context = canvas.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (made) => (made ? resolve(made) : reject(new Error('no blob'))),
      'image/jpeg',
      0.8,
    ),
  )
  return { blob, width: canvas.width, height: canvas.height }
}

const kB = (bytes: number) => `${Math.round(bytes / 1000)} kB`

export async function readPhoto(file: File, route: string): Promise<Photo> {
  const start = performance.now()
  const bitmap = await createImageBitmap(file).catch((error: unknown) => {
    log(`${route}: CANNOT OPEN ${file.name}, type "${file.type}", ${kB(file.size)}: ${error}`)
    throw error
  })
  const opened = performance.now()
  const small = await shrink(bitmap, 1600)
  const shrunk = performance.now()
  const large = await shrink(bitmap, 2048)
  log(
    `${route}: "${file.name}", type "${file.type}", ${kB(file.size)}, ${bitmap.width}×${bitmap.height} (${bitmap.width > bitmap.height ? 'lying' : 'standing'}). ` +
      `Opened in ${Math.round(opened - start)} ms, 1600 px made in ${Math.round(shrunk - opened)} ms: ${kB(small.blob.size)}. 2048 px: ${kB(large.blob.size)}`,
  )
  const ratio = bitmap.height / bitmap.width
  bitmap.close()
  return {
    name: file.name,
    ratio,
    urls: { 1600: URL.createObjectURL(small.blob), 2048: URL.createObjectURL(large.blob) },
  }
}

interface Drawing {
  name: string
  angle: number
  facing: 1 | -1
  slant: number
}
export const drawings: Drawing[] = [
  { name: 'Half way, facing right', angle: 37, facing: 1, slant: 0 },
  { name: 'Leaning back, facing left', angle: 101, facing: -1, slant: 0 },
  { name: 'Just below flat, facing right', angle: -4, facing: 1, slant: 0 },
  { name: 'Phone held at a slant, facing left', angle: 58, facing: -1, slant: 4 },
]

/** A person from the side, with a dot on the hip and on the shoulder. */
export async function drawPhoto({ name, angle, facing, slant }: Drawing): Promise<Photo> {
  const canvas = document.createElement('canvas')
  canvas.width = 3000
  canvas.height = 2250
  const c = canvas.getContext('2d')!
  c.translate(1500, 1125)
  c.rotate((slant * Math.PI) / 180)
  c.translate(-1500, -1125)
  c.fillStyle = '#c9c2b4'
  c.fillRect(-500, -500, 4000, 2300)
  c.fillStyle = '#d8d3c8'
  for (let x = -500; x < 3500; x += 400) c.fillRect(x, -500, 200, 2300)
  c.fillStyle = '#8a6a4c'
  c.fillRect(-500, 1800, 4000, 1000)
  c.fillStyle = '#3f6f78'
  c.fillRect(250, 1770, 2500, 50)
  c.translate(1500 - facing * 350, 1640)
  c.scale(facing, 1)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const limb = (colour: string, width: number, ...points: [number, number][]) => {
    c.strokeStyle = colour
    c.lineWidth = width
    c.beginPath()
    points.forEach(([x, y]) => c.lineTo(x, y))
    c.stroke()
  }
  const a = (angle * Math.PI) / 180
  const at = (length: number, off = 0): [number, number] => [
    Math.cos(a) * length + Math.sin(a) * off,
    -Math.sin(a) * length + Math.cos(a) * off,
  ]
  const shoulder = at(620)
  const head = at(850, 20)
  limb('#2f3b57', 230, [0, 0], [480, 30], [980, 70])
  limb('#c98f6b', 110, [980, 70], [1040, -60])
  limb('#9c3f4c', 260, [0, 0], at(600))
  limb('#c98f6b', 110, at(700), head)
  c.fillStyle = '#c98f6b'
  c.beginPath()
  c.arc(head[0], head[1], 125, 0, 7)
  c.fill()
  limb(
    '#b87d5a',
    90,
    shoulder,
    [shoulder[0] + 230, Math.min(60, shoulder[1] + 260)],
    [shoulder[0] + 420, 90],
  )
  for (const [x, y] of [[0, 0] as const, shoulder]) {
    c.fillStyle = '#fff'
    c.beginPath()
    c.arc(x, y, 16, 0, 7)
    c.fill()
    c.fillStyle = '#111'
    c.beginPath()
    c.arc(x, y, 6, 0, 7)
    c.fill()
  }
  const [small, large] = [await shrink(canvas, 1600), await shrink(canvas, 2048)]
  return {
    name,
    ratio: 0.75,
    urls: { 1600: URL.createObjectURL(small.blob), 2048: URL.createObjectURL(large.blob) },
    drawnAt: angle,
  }
}
