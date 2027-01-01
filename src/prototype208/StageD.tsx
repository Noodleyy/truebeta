// PROTOTYPE for ticket 208, throwaway. Variant D: the figure of A with a smooth body, that moves from
// any pose to the next one. It draws outside React, so that a movement costs no renders.
import { useEffect, useRef } from 'react'
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene as World,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
  type BufferGeometry as Geometry,
  type Material,
} from 'three'
import { blend, poseAt, type Pose, type Scene, type V } from './figure.ts'
import type { Stretch } from './stretches.ts'

const vector = (each: V) => new Vector3(...each)
const sideways = new Vector3(1, 0, 0)
const upwards = new Vector3(0, 1, 0)

/** Straight between stops of [distance, value]. */
function along(stops: readonly (readonly [number, number])[], at: number) {
  const next = stops.findIndex(([from]) => from >= at)
  if (next === 0) return stops[0]![1]
  if (next < 0) return stops.at(-1)![1]
  const [x1, y1] = stops[next - 1]!
  const [x2, y2] = stops[next]!
  const t = (at - x1) / (x2 - x1)
  return y1 + (y2 - y1) * t * t * (3 - 2 * t)
}

const around = 20
const capRings = 5
/** A soft tube along points, thicker and thinner along the way, with round ends. */
class Tube {
  readonly geometry = new BufferGeometry()
  private readonly positions: BufferAttribute
  private readonly colours: BufferAttribute
  constructor(points: number) {
    const rings = points + 2 * capRings
    this.positions = new BufferAttribute(new Float32Array(rings * around * 3), 3)
    this.colours = new BufferAttribute(new Float32Array(rings * around * 3), 3)
    this.geometry.setAttribute('position', this.positions)
    this.geometry.setAttribute('color', this.colours)
    const index: number[] = []
    for (let ring = 0; ring < rings - 1; ring++)
      for (let at = 0; at < around; at++) {
        const a = ring * around + at
        const b = ring * around + ((at + 1) % around)
        index.push(a, b, a + around, b, b + around, a + around)
      }
    this.geometry.setIndex(index)
  }
  update(
    path: Vector3[],
    wide: (distance: number) => number,
    deep: (distance: number) => number,
    paint: (distance: number) => Color,
    firstSide: Vector3,
  ) {
    let side = firstSide.clone()
    let ring = 0
    const put = (centre: Vector3, way: Vector3, scale: number, at: number) => {
      side = side.clone().addScaledVector(way, -side.dot(way)).normalize()
      const other = new Vector3().crossVectors(way, side)
      const colour = paint(at)
      for (let step = 0; step < around; step++) {
        const angle = (step / around) * Math.PI * 2
        const x = Math.cos(angle) * wide(at) * scale
        const y = Math.sin(angle) * deep(at) * scale
        const index = ring * around + step
        this.positions.setXYZ(
          index,
          centre.x + side.x * x + other.x * y,
          centre.y + side.y * x + other.y * y,
          centre.z + side.z * x + other.z * y,
        )
        this.colours.setXYZ(index, colour.r, colour.g, colour.b)
      }
      ring++
    }
    const way = (at: number) =>
      path[Math.min(path.length - 1, at + 1)]!.clone()
        .sub(path[Math.max(0, at - 1)]!)
        .normalize()
    const cap = (at: number, distance: number, end: 1 | -1) => {
      const radius = Math.min(wide(distance), deep(distance))
      for (let step = 0; step < capRings; step++) {
        const part = end < 0 ? step : capRings - 1 - step
        const angle = (part / capRings) * (Math.PI / 2)
        const centre = path[at]!.clone().addScaledVector(way(at), end * radius * Math.cos(angle))
        put(centre, way(at), Math.max(0.001, Math.sin(angle)), distance)
      }
    }
    cap(0, 0, -1)
    let distance = 0
    path.forEach((centre, at) => {
      if (at > 0) distance += centre.distanceTo(path[at - 1]!)
      put(centre, way(at), 1, distance)
    })
    cap(path.length - 1, distance, 1)
    this.positions.needsUpdate = true
    this.colours.needsUpdate = true
    this.geometry.computeVertexNormals()
    this.geometry.computeBoundingSphere()
  }
}

/** From `a` by way of a softly bent `b` to `c`. */
function bent(a: Vector3, b: Vector3, c: Vector3, soft: number, points: number) {
  const before = b.clone().lerp(a, soft / a.distanceTo(b))
  const after = b.clone().lerp(c, soft / b.distanceTo(c))
  const third = Math.floor(points / 3)
  const rest = points - 2 * third
  return [
    ...Array.from({ length: third }, (_, at) => a.clone().lerp(before, at / third)),
    ...Array.from({ length: rest }, (_, at) => {
      const t = at / (rest - 1)
      return before.clone().lerp(b, t).lerp(b.clone().lerp(after, t), t)
    }),
    ...Array.from({ length: third }, (_, at) => after.clone().lerp(c, (at + 1) / third)),
  ]
}

const torsoWide = [
  [0, 0.105],
  [0.06, 0.128],
  [0.21, 0.106],
  [0.38, 0.134],
  [0.48, 0.156],
  [0.545, 0.152],
  [0.6, 0.088],
  [0.635, 0.05],
  [0.74, 0.046],
] as const
const torsoDeep = [
  [0, 0.085],
  [0.06, 0.098],
  [0.21, 0.082],
  [0.38, 0.096],
  [0.48, 0.088],
  [0.545, 0.066],
  [0.6, 0.05],
  [0.635, 0.047],
  [0.74, 0.046],
] as const
const leg = [
  [0, 0.082],
  [0.16, 0.079],
  [0.36, 0.055],
  [0.42, 0.053],
  [0.47, 0.048],
  [0.56, 0.051],
  [0.74, 0.034],
  [0.84, 0.031],
] as const
const arm = [
  [0, 0.05],
  [0.07, 0.05],
  [0.24, 0.034],
  [0.29, 0.034],
  [0.35, 0.036],
  [0.5, 0.024],
  [0.56, 0.023],
] as const
/** How much of the colour: soft at both ends of the thigh. */
const stretched = [
  [0, 0],
  [0.03, 0.2],
  [0.1, 1],
  [0.34, 1],
  [0.44, 0],
] as const

const tokens = {
  body: '--color-text',
  stretched: '--color-trio-1-line',
  weight: '--color-edge',
  things: '--color-edge',
  floor: '--color-fill',
} as const

/** One WebGL picture of the figure. */
function createStage(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap
  const world = new World()
  const sky = new HemisphereLight(0xffffff, 0x9a8fa8, 2)
  const sun = new DirectionalLight(0xffffff, 2.3)
  sun.position.set(1, 2.8, 1.8)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.radius = 5
  sun.shadow.normalBias = 0.02
  Object.assign(sun.shadow.camera, { left: -1.5, right: 1.5, top: 1.8, bottom: -1.4, far: 7 })
  const back = new DirectionalLight(0xffffff, 0.9)
  back.position.set(-1.6, 1.4, -1.8)
  world.add(sky, sun, back)

  const colours = Object.fromEntries(
    Object.keys(tokens).map((key) => [key, new Color()]),
  ) as Record<keyof typeof tokens, Color>
  const soft = { roughness: 0.72, metalness: 0 }
  const skin = new MeshStandardMaterial({ ...soft, vertexColors: true })
  const plain = new MeshStandardMaterial(soft)
  const iron = new MeshStandardMaterial({ roughness: 0.45, metalness: 0.15 })
  const wood = new MeshStandardMaterial({ roughness: 0.9 })
  const ground = new MeshStandardMaterial({ roughness: 1 })

  const figure = new Group()
  world.add(figure)
  const mesh = (geometry: Geometry, material: Material) => {
    const made = new Mesh(geometry, material)
    made.castShadow = true
    made.receiveShadow = true
    made.frustumCulled = false
    figure.add(made)
    return made
  }
  const torso = new Tube(40)
  mesh(torso.geometry, skin)
  const legs = [new Tube(27), new Tube(27)]
  const arms = [new Tube(24), new Tube(24)]
  for (const each of [...legs, ...arms]) mesh(each.geometry, skin)
  const ball = new SphereGeometry(1, 28, 20)
  const head = mesh(ball, plain)
  const nose = mesh(ball, plain)
  const feet = [mesh(ball, plain), mesh(ball, plain)]
  const hands = [mesh(ball, plain), mesh(ball, plain)]
  const bar = new CylinderGeometry(0.016, 0.016, 0.2, 14)
  const disc = new CylinderGeometry(0.055, 0.055, 0.045, 28)
  const dumbbells = [0, 1].map(() => {
    const group = new Group()
    for (const [geometry, y] of [
      [bar, 0],
      [disc, -0.1],
      [disc, 0.1],
    ] as const) {
      const part = new Mesh(geometry, iron)
      part.position.y = y
      part.castShadow = true
      part.receiveShadow = true
      group.add(part)
    }
    world.add(group)
    return group
  })
  const things = new Group()
  world.add(things)
  let thingsOf = ''
  const view = new PerspectiveCamera(24, 1, 0.1, 20)
  const basis = (x: Vector3, y: Vector3, z: Vector3) =>
    new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z))

  function setThings(scene: Scene, id: string) {
    if (thingsOf === id) return
    thingsOf = id
    things.clear()
    const floor = new Mesh(new CircleGeometry(1.15, 64), ground)
    floor.rotation.x = -Math.PI / 2
    floor.position.z = 0.25
    things.add(floor)
    for (const box of scene.boxes) {
      const made = new Mesh(new BoxGeometry(...box.size), wood)
      made.position.set(...box.centre)
      made.castShadow = true
      things.add(made)
    }
    if (scene.wall !== undefined) {
      const wall = new Mesh(new PlaneGeometry(1.6, 1.08), ground)
      wall.position.set(0, 0.54, scene.wall)
      things.add(wall)
    }
    for (const each of things.children) each.receiveShadow = true
  }

  return {
    dispose() {
      renderer.dispose()
    },
    readColours(from: HTMLElement) {
      const probe = document.createElement('span')
      from.append(probe)
      const read = (token: string) => {
        probe.style.color = `var(${token})`
        return new Color(getComputedStyle(probe).color)
      }
      for (const [key, token] of Object.entries(tokens))
        colours[key as keyof typeof tokens].copy(read(token))
      // Pure `text` is too dark, or too white, to show light and shade. The weights stand out from it.
      const dark = colours.body.getHSL({ h: 0, s: 0, l: 0 }).l > 0.5
      colours.body.lerp(read('--color-edge'), dark ? 0.12 : 0.6)
      if (!dark) colours.weight.lerp(read('--color-text'), 0.9)
      probe.remove()
      plain.color.copy(colours.body)
      iron.color.copy(colours.weight)
      wood.color.copy(colours.things)
      ground.color.copy(colours.floor)
    },
    draw(
      scene: Scene,
      stretch: Stretch,
      turn: number,
      size: { w: number; h: number; ratio: number },
    ) {
      setThings(scene, stretch.id)
      const spine = scene.body.spine.map(vector)
      const first = spine[1]!.clone().sub(spine[0]!).normalize()
      const curve = new CatmullRomCurve3(
        [spine[0]!.clone().addScaledVector(first, -0.05), ...spine],
        false,
        'centripetal',
      )
      // Up to inside the head.
      const path = Array.from({ length: 40 }, (_, at) => curve.getPointAt((at / 39) * 0.95))
      torso.update(
        path,
        (at) => along(torsoWide, at),
        (at) => along(torsoDeep, at),
        () => colours.body,
        sideways,
      )
      scene.body.legs.forEach(({ hip, knee, ankle, toes }, at) => {
        const points = [hip, knee, ankle].map(vector) as [Vector3, Vector3, Vector3]
        legs[at]!.update(
          bent(...points, 0.04, 27),
          (each) => along(leg, each),
          (each) => along(leg, each),
          (each) => colours.body.clone().lerp(colours.stretched, along(stretched, each)),
          new Vector3(0.3, 0.2, 1),
        )
        const front = vector(toes).normalize()
        const top = points[1].clone().sub(points[2])
        top.addScaledVector(front, -top.dot(front)).normalize()
        const foot = feet[at]!
        foot.scale.set(0.038, 0.032, 0.108)
        foot.position.copy(points[2]).addScaledVector(front, 0.058).addScaledVector(top, -0.014)
        foot.quaternion.copy(basis(new Vector3().crossVectors(top, front), top, front))
      })
      scene.body.arms.forEach(({ shoulder, elbow, hand }, at) => {
        const points = [shoulder, elbow, hand].map(vector) as [Vector3, Vector3, Vector3]
        arms[at]!.update(
          bent(...points, 0.045, 24),
          (each) => along(arm, each),
          (each) => along(arm, each),
          () => colours.body,
          new Vector3(0.2, 0.3, 1),
        )
        const way = points[2].clone().sub(points[1]).normalize()
        const fist = hands[at]!
        fist.scale.set(0.033, 0.045, 0.033)
        fist.position.copy(points[2])
        fist.quaternion.setFromUnitVectors(upwards, way)
      })
      const headUp = spine[5]!.clone().sub(spine[4]!).normalize()
      const headFront = new Vector3().crossVectors(sideways, headUp)
      head.position.copy(spine[5]!)
      head.scale.set(0.09, 0.112, 0.1)
      head.quaternion.copy(basis(sideways, headUp, headFront))
      nose.position
        .copy(spine[5]!)
        .addScaledVector(headFront, 0.098)
        .addScaledVector(headUp, -0.012)
      nose.scale.set(0.014, 0.02, 0.016)
      nose.quaternion.copy(head.quaternion)
      dumbbells.forEach((group, at) => {
        const each = scene.dumbbells[at]
        group.visible = each !== undefined
        if (!each) return
        group.position.set(...each.centre)
        group.quaternion.setFromUnitVectors(upwards, vector(each.along).normalize())
        group.scale.setScalar(each.size)
      })
      if (size.w === 0) return
      renderer.setPixelRatio(size.ratio)
      if (
        canvas.width !== Math.floor(size.w * size.ratio) ||
        canvas.height !== Math.floor(size.h * size.ratio)
      )
        renderer.setSize(size.w, size.h, false)
      view.aspect = size.w / size.h
      const a = (turn * Math.PI) / 180
      const t = (stretch.view.tilt * Math.PI) / 180
      const middle = new Vector3(0, scene.camH ?? stretch.view.height, stretch.view.z ?? 0.15)
      const far =
        (scene.camW ?? stretch.view.width) /
        2 /
        (Math.tan((view.fov * Math.PI) / 360) * view.aspect)
      view.position.set(Math.sin(a) * Math.cos(t), Math.sin(t), Math.cos(a) * Math.cos(t))
      view.position.multiplyScalar(far).add(middle)
      view.lookAt(middle)
      view.updateProjectionMatrix()
      renderer.render(world, view)
    },
  }
}
type Stage = ReturnType<typeof createStage>
const ratio = () => Math.min(devicePixelRatio, 2)
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const lessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** What the figure is asked to do: go round for ever, or go to one pose and stay. */
export type Wish = { plays: true; from: number } | { plays: false; pose: Pose }

/** The figure that moves, and turns by dragging. */
export function LiveFigure({
  stretch,
  wish,
  turns,
  look,
  onStep,
  className,
}: {
  stretch: Stretch
  wish: Wish
  /** How often the button to turn it was pressed. */
  turns: number
  /** Changes when the Palette or mode does. */
  look: string
  onStep: (step: number) => void
  className?: string
}) {
  'use no memo'
  const canvas = useRef<HTMLCanvasElement>(null)
  const api = useRef<{
    wish: (wish: Wish) => void
    turnBy: (by: number, soft: boolean) => void
    redraw: (colours: boolean) => void
  }>(undefined)
  const tell = useRef(onStep)
  useEffect(() => {
    tell.current = onStep
  })

  useEffect(() => {
    const element = canvas.current!
    const stage = createStage(element)
    stage.readColours(element.parentElement!)
    let shown: Pose | undefined
    let now: Wish | undefined
    /** The pose at the moment of a new wish, and when that was. */
    let from: { pose: Pose; at: number; takes: number } | undefined
    let played = 0
    let step = -1
    let turn = stretch.view.turn
    let turnTo = turn
    let last = 0
    let frame = 0
    const draw = (time: number) => {
      frame = 0
      const passed = last ? Math.min(0.1, (time - last) / 1000) : 0
      last = time
      if (!now) return
      let goal: Pose
      if (now.plays) {
        // It waits for the figure to arrive at the step.
        if (!from) played += passed
        const moment = poseAt(stretch.moments, played)
        goal = moment.pose
        if (moment.step !== step) {
          step = moment.step
          tell.current(step)
        }
      } else goal = now.pose
      if (from) {
        const t = Math.min(1, (time - from.at) / from.takes)
        shown = blend(from.pose, goal, ease(t))
        if (t === 1) from = undefined
      } else shown = goal
      turn += (turnTo - turn) * (1 - Math.exp(-passed * 9))
      const turning = Math.abs(turnTo - turn) > 0.1
      if (!turning) turn = turnTo
      stage.draw(stretch.scene(shown), stretch, turn, {
        w: element.clientWidth,
        h: element.clientHeight,
        ratio: ratio(),
      })
      if (now.plays || from || turning) frame = requestAnimationFrame(draw)
      else last = 0
    }
    const ask = () => {
      if (!frame) frame = requestAnimationFrame(draw)
    }
    const sizes = new ResizeObserver(ask)
    sizes.observe(element)
    api.current = {
      wish(next) {
        now = next
        if (next.plays) {
          played = next.from
          step = -1
        }
        if (shown && !lessMotion()) {
          const goal = next.plays ? poseAt(stretch.moments, next.from).pose : next.pose
          // A larger movement takes longer. Camera and hands do not count.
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
      turnBy(by, soft) {
        turnTo += by
        if (!soft || lessMotion()) turn = turnTo
        ask()
      },
      redraw(colours) {
        if (colours) stage.readColours(element.parentElement!)
        ask()
      },
    }
    return () => {
      cancelAnimationFrame(frame)
      sizes.disconnect()
      stage.dispose()
    }
  }, [stretch])

  useEffect(() => api.current?.wish(wish), [wish, stretch])
  useEffect(() => api.current?.redraw(true), [look])
  const turned = useRef(0)
  useEffect(() => {
    api.current?.turnBy((turns - turned.current) * 45, true)
    turned.current = turns
  }, [turns])

  const drag = useRef<number>(undefined)
  return (
    <canvas
      ref={canvas}
      aria-hidden
      className={className}
      onPointerDown={(event) => {
        drag.current = event.clientX
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={(event) => {
        if (drag.current === undefined) return
        api.current?.turnBy((drag.current - event.clientX) * 0.6, false)
        drag.current = event.clientX
      }}
      onPointerUp={() => (drag.current = undefined)}
      onPointerCancel={() => (drag.current = undefined)}
    />
  )
}

// A browser keeps only some WebGL canvases alive, so all still pictures come from one.
let shared: { stage: Stage; canvas: HTMLCanvasElement } | undefined

/** A still picture of a pose. */
export function StillFigure({
  stretch,
  pose,
  look,
  className,
}: {
  stretch: Stretch
  pose: Pose
  look: string
  className?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const element = canvas.current!
    const draw = () => {
      const { clientWidth: w, clientHeight: h } = element
      if (w === 0) return
      if (!shared) {
        const source = document.createElement('canvas')
        shared = { canvas: source, stage: createStage(source) }
      }
      shared.stage.readColours(element.parentElement!)
      shared.stage.draw(stretch.scene(pose), stretch, stretch.view.turn, { w, h, ratio: ratio() })
      element.width = shared.canvas.width
      element.height = shared.canvas.height
      element.getContext('2d')!.drawImage(shared.canvas, 0, 0)
    }
    const sizes = new ResizeObserver(draw)
    sizes.observe(element)
    return () => sizes.disconnect()
  }, [stretch, pose, look])
  return <canvas ref={canvas} aria-hidden className={className} />
}
