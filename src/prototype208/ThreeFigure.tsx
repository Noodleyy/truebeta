// PROTOTYPE for ticket 208, throwaway. The same figure with three.js, loaded only when it is opened.
import { useEffect, useRef } from 'react'
import {
  AmbientLight,
  BoxGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshLambertMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene as World,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import type { Part, Scene } from './figure.ts'
import type { Stretch } from './stretches.ts'

const tokens: Record<Part | 'floor' | 'wall' | 'box', string> = {
  body: '--color-text',
  foot: '--color-text',
  stretched: '--color-trio-1-line',
  weight: '--color-edge',
  floor: '--color-fill',
  wall: '--color-fill',
  box: '--color-edge',
}

function build(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap
  const world = new World()
  world.add(new AmbientLight(0xffffff, 1.9))
  const sun = new DirectionalLight(0xffffff, 2.2)
  sun.position.set(0.8, 2.6, 1.6)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.radius = 6
  Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 1.4, bottom: -1.2, far: 6 })
  world.add(sun)
  const materials = Object.fromEntries(
    Object.keys(tokens).map((key) => [key, new MeshLambertMaterial()]),
  ) as Record<keyof typeof tokens, MeshLambertMaterial>
  const figure = new Group()
  world.add(figure)
  const ball = new SphereGeometry(1, 20, 14)
  const head = new Mesh(new SphereGeometry(0.105, 28, 20), materials.body)
  head.castShadow = true
  figure.add(head)
  const limbs: { mesh: Mesh; ends: [Mesh, Mesh] }[] = []
  const things = new Group()
  world.add(things)
  const view = new PerspectiveCamera(24, 1, 0.1, 20)
  const upwards = new Vector3(0, 1, 0)

  return {
    dispose() {
      renderer.dispose()
    },
    colours() {
      const probe = document.createElement('span')
      canvas.parentElement!.append(probe)
      for (const [key, token] of Object.entries(tokens)) {
        probe.style.color = `var(${token})`
        materials[key as Part].color = new Color(getComputedStyle(probe).color)
        // Pure `text` is too dark to show any light and shade.
        if (token === '--color-text') {
          probe.style.color = 'var(--color-edge)'
          materials[key as Part].color.lerp(new Color(getComputedStyle(probe).color), 0.35)
        }
      }
      probe.remove()
    },
    draw(scene: Scene, stretch: Stretch, turn: number) {
      if (things.children.length === 0) {
        const floor = new Mesh(new CircleGeometry(0.95, 48), materials.floor)
        floor.rotation.x = -Math.PI / 2
        floor.position.z = 0.15
        floor.receiveShadow = true
        things.add(floor)
        for (const box of scene.boxes) {
          const mesh = new Mesh(new BoxGeometry(...box.size), materials.box)
          mesh.position.set(...box.centre)
          mesh.castShadow = true
          mesh.receiveShadow = true
          things.add(mesh)
        }
        if (scene.wall !== undefined) {
          const wall = new Mesh(new PlaneGeometry(1.44, 1), materials.wall)
          wall.position.set(0, 0.5, scene.wall)
          wall.receiveShadow = true
          things.add(wall)
        }
      }
      scene.limbs.forEach(({ a, b, ra, rb, part }, at) => {
        let limb = limbs[at]
        if (!limb) {
          const mesh = new Mesh(new CylinderGeometry(rb, ra, 1, 18), materials[part])
          const ends: [Mesh, Mesh] = [
            new Mesh(ball, materials[part]),
            new Mesh(ball, materials[part]),
          ]
          limb = { mesh, ends }
          limbs.push(limb)
          for (const each of [mesh, ...ends]) {
            each.castShadow = true
            figure.add(each)
          }
        }
        const from = new Vector3(...a)
        const to = new Vector3(...b)
        const way = to.clone().sub(from)
        limb.mesh.position.copy(from).addScaledVector(way, 0.5)
        limb.mesh.scale.set(1, Math.max(0.001, way.length()), 1)
        limb.mesh.quaternion.copy(new Quaternion().setFromUnitVectors(upwards, way.normalize()))
        limb.ends[0].position.copy(from)
        limb.ends[0].scale.setScalar(ra)
        limb.ends[1].position.copy(to)
        limb.ends[1].scale.setScalar(rb)
      })
      limbs.forEach((limb, at) => {
        for (const each of [limb.mesh, ...limb.ends]) each.visible = at < scene.limbs.length
      })
      head.position.set(...scene.head.centre)
      const { clientWidth: w, clientHeight: h } = canvas
      if (w === 0) return
      if (canvas.width !== Math.round(w * renderer.getPixelRatio())) renderer.setSize(w, h, false)
      view.aspect = w / h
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

export default function ThreeFigure({
  scene,
  stretch,
  turn,
  look,
  className,
}: {
  scene: Scene
  stretch: Stretch
  turn: number
  /** Changes when the Palette or mode does. */
  look: string
  className?: string
}) {
  'use no memo'
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<ReturnType<typeof build>>(undefined)
  useEffect(() => {
    stage.current = build(canvas.current!)
    stage.current.colours()
    return () => stage.current?.dispose()
  }, [])
  useEffect(() => {
    stage.current?.colours()
  }, [look])
  useEffect(() => {
    stage.current?.draw(scene, stretch, turn)
  })
  return <canvas ref={canvas} aria-hidden className={className} />
}
