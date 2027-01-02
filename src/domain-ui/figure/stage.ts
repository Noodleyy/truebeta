// One WebGL picture of the figure: the lights, the floor, what it stands on, its dumbbells and itself.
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
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene as World,
  Vector3,
  WebGLRenderer,
} from 'three'
import { createGlass, type Palette } from './glass.ts'
import type { Levels } from './levels.ts'
import type { View } from './poses.ts'
import type { Scene } from './skeleton.ts'

const upwards = new Vector3(0, 1, 0)

const tokens = {
  text: '--color-text',
  edge: '--color-edge',
  card: '--color-card',
  fill: '--color-fill',
  stretches: '--color-trio-1-line',
  works: '--color-trio-3-line',
} as const

export interface Size {
  width: number
  height: number
}

/** Draws on `canvas`, or nothing when the device cannot draw it. */
export function createStage(canvas: HTMLCanvasElement) {
  // Three writes to the console when it gets no context, so ask for one first.
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!context) return undefined
  const renderer = new WebGLRenderer({ canvas, context, antialias: true, alpha: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap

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

  const colours: Palette = {
    text: new Color(),
    edge: new Color(),
    card: new Color(),
    fill: new Color(),
    stretches: new Color(),
    works: new Color(),
    dark: false,
  }
  const iron = new MeshStandardMaterial({ roughness: 0.45, metalness: 0.15 })
  const wood = new MeshStandardMaterial({ roughness: 0.9 })
  const ground = new MeshStandardMaterial({ roughness: 1 })
  const body = new Group()
  world.add(body)
  const figure = createGlass(body)
  const bar = new CylinderGeometry(0.016, 0.016, 0.2, 14)
  const disc = new CylinderGeometry(0.055, 0.055, 0.045, 28)
  const dumbbells = [0, 1].map(() => {
    const dumbbell = new Group()
    for (const [geometry, y] of [
      [bar, 0],
      [disc, -0.1],
      [disc, 0.1],
    ] as const) {
      const part = new Mesh(geometry, iron)
      part.position.y = y
      part.castShadow = true
      part.receiveShadow = true
      dumbbell.add(part)
    }
    world.add(dumbbell)
    return dumbbell
  })
  const things = new Group()
  world.add(things)
  /** What is there, as text, so that it is made again only for another scene. */
  let thingsOf = ''
  const camera = new PerspectiveCamera(24, 1, 0.1, 20)

  function setThings({ boxes, wall }: Scene) {
    const now = JSON.stringify([boxes, wall])
    if (thingsOf === now) return
    thingsOf = now
    for (const each of things.children) (each as Mesh).geometry.dispose()
    things.clear()
    const floor = new Mesh(new CircleGeometry(1.15, 64), ground)
    floor.rotation.x = -Math.PI / 2
    floor.position.z = 0.25
    things.add(floor)
    for (const box of boxes) {
      const made = new Mesh(new BoxGeometry(...box.size), wood)
      made.position.set(...box.centre)
      made.castShadow = true
      things.add(made)
    }
    if (wall !== undefined) {
      const made = new Mesh(new PlaneGeometry(1.6, 1.08), ground)
      made.position.set(0, 0.54, wall)
      things.add(made)
    }
    for (const each of things.children) each.receiveShadow = true
  }

  return {
    /** Takes the colours of the Palette and mode as they are at `from`. */
    readColours(from: HTMLElement) {
      const probe = document.createElement('span')
      from.append(probe)
      for (const key of Object.keys(tokens) as (keyof typeof tokens)[]) {
        probe.style.color = `var(${tokens[key]})`
        colours[key].set(getComputedStyle(probe).color)
      }
      probe.remove()
      colours.dark = colours.text.getHSL({ h: 0, s: 0, l: 0 }).l > 0.5
      iron.color.copy(colours.edge)
      if (!colours.dark) iron.color.lerp(colours.text, 0.75)
      wood.color.copy(colours.edge).lerp(colours.card, colours.dark ? 0.25 : 0.3)
      ground.color.copy(colours.fill)
      figure.recolour(colours)
    },
    /** `turn` is in degrees to the side of the figure. */
    draw(scene: Scene, levels: Levels, view: View, turn: number, { width, height }: Size) {
      if (width === 0 || height === 0) return
      const ratio = Math.min(devicePixelRatio, 2)
      renderer.setPixelRatio(ratio)
      if (
        canvas.width !== Math.floor(width * ratio) ||
        canvas.height !== Math.floor(height * ratio)
      )
        renderer.setSize(width, height, false)
      setThings(scene)
      camera.aspect = width / height
      const a = (turn * Math.PI) / 180
      const t = (view.tilt * Math.PI) / 180
      const middle = new Vector3(0, scene.camH ?? view.height, view.z ?? 0.15)
      const far =
        (scene.camW ?? view.width) / 2 / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect)
      camera.position.set(Math.sin(a) * Math.cos(t), Math.sin(t), Math.cos(a) * Math.cos(t))
      camera.position.multiplyScalar(far).add(middle)
      camera.lookAt(middle)
      camera.updateProjectionMatrix()
      figure.update(scene.body, levels)
      dumbbells.forEach((dumbbell, at) => {
        const each = scene.dumbbells[at]
        dumbbell.visible = each !== undefined
        if (!each) return
        dumbbell.position.set(...each.centre)
        dumbbell.quaternion.setFromUnitVectors(upwards, new Vector3(...each.along).normalize())
        dumbbell.scale.setScalar(each.size)
      })
      renderer.render(world, camera)
    },
    /** Gives everything back, also the context: a browser keeps only a few of those. */
    dispose() {
      world.traverse((each) => {
        if (!(each instanceof Mesh)) return
        const { geometry, material } = each as Mesh<Mesh['geometry'], MeshStandardMaterial>
        geometry.dispose()
        material.dispose()
      })
      sun.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
