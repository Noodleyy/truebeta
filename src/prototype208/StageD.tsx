// PROTOTYPE for ticket 208, throwaway. Variant D: the figure of A with a smooth body, that moves from
// any pose to the next one. It draws outside React, so that a movement costs no renders.
import { useEffect, useRef } from 'react'
import {
  BoxGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene as World,
  Vector3,
  WebGLRenderer,
} from 'three'
import { createFigure, type Levels, type Palette } from './bodies.ts'
import { blend, poseAt, type Pose, type Scene, type V } from './figure.ts'
import { flatDumbbells, type Style } from './options.ts'
import type { Stretch } from './stretches.ts'

const vector = (each: V) => new Vector3(...each)
const upwards = new Vector3(0, 1, 0)

const tokens = {
  text: '--color-text',
  edge: '--color-edge',
  card: '--color-card',
  fill: '--color-fill',
  stretches: '--color-trio-1-line',
  works: '--color-trio-3-line',
} as const

/** What stretches and works in this pose, and how much. */
function levelsOf(stretch: Stretch, pose: Pose): Levels {
  return Object.fromEntries(
    Object.entries(stretch.zones).map(([zone, kind]) => [
      zone,
      { kind, level: (kind === 'works' ? pose.active : pose.deep) ?? 0 },
    ]),
  )
}

/** One WebGL picture of the figure. */
function createStage(canvas: HTMLCanvasElement, style: Style) {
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

  const colours = {
    ...Object.fromEntries(Object.keys(tokens).map((key) => [key, new Color()])),
    dark: false,
  } as unknown as Palette
  const iron = new MeshStandardMaterial({ roughness: 0.45, metalness: 0.15 })
  const wood = new MeshStandardMaterial({ roughness: 0.9 })
  const ground = new MeshStandardMaterial({ roughness: 1 })
  const group = new Group()
  world.add(group)
  const figure = createFigure(style, group)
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
      colours.dark = colours.text.getHSL({ h: 0, s: 0, l: 0 }).l > 0.5
      probe.remove()
      iron.color.copy(colours.edge)
      if (!colours.dark) iron.color.lerp(colours.text, 0.75)
      wood.color.copy(colours.edge).lerp(colours.card, colours.dark ? 0.25 : 0.3)
      ground.color.copy(colours.fill)
      figure.recolour(colours)
    },
    draw(
      pose: Pose,
      stretch: Stretch,
      turn: number,
      size: { w: number; h: number; ratio: number },
    ) {
      const scene = stretch.scene(flatDumbbells() ? { ...pose, flat: 1 } : pose)
      setThings(scene, stretch.id)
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
      view.updateMatrixWorld()
      figure.update(scene.body, levelsOf(stretch, pose), view)
      dumbbells.forEach((group, at) => {
        const each = scene.dumbbells[at]
        group.visible = each !== undefined
        if (!each) return
        group.position.set(...each.centre)
        group.quaternion.setFromUnitVectors(upwards, vector(each.along).normalize())
        group.scale.setScalar(each.size)
      })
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
  style,
  stretch,
  wish,
  turns,
  look,
  onStep,
  className,
}: {
  style: Style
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
    const stage = createStage(element, style)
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
      stage.draw(shown, stretch, turn, {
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
  }, [stretch, style])

  useEffect(() => api.current?.wish(wish), [wish, stretch, style, look])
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
let shared: { stage: Stage; canvas: HTMLCanvasElement; style: Style } | undefined

/** A still picture of a pose. */
export function StillFigure({
  style,
  stretch,
  pose,
  look,
  className,
}: {
  style: Style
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
      if (shared?.style !== style) {
        shared?.stage.dispose()
        const source = document.createElement('canvas')
        shared = { canvas: source, stage: createStage(source, style), style }
      }
      shared.stage.readColours(element.parentElement!)
      shared.stage.draw(pose, stretch, stretch.view.turn, { w, h, ratio: ratio() })
      element.width = shared.canvas.width
      element.height = shared.canvas.height
      element.getContext('2d')!.drawImage(shared.canvas, 0, 0)
    }
    const sizes = new ResizeObserver(draw)
    sizes.observe(element)
    return () => sizes.disconnect()
  }, [style, stretch, pose, look])
  return <canvas ref={canvas} aria-hidden className={className} />
}
