/* eslint-disable */
// PROTOTYPE for ticket 194, throwaway.

/** In photo units: the photo is always 1000 wide, so points fit any size of the same photo. */
export interface Point {
  x: number
  y: number
}
export const WIDTH = 1000

export type PointName = 'hip' | 'shoulder' | 'floorLeft' | 'floorRight'
export type Points = Partial<Record<PointName, Point>>
export type FloorMode = 'level' | 'line' | 'straighten'
export type Facing = 'left' | 'right'

export const pointWords: Record<PointName, string> = {
  hip: 'Hip',
  shoulder: 'Shoulder',
  floorLeft: 'Floor left',
  floorRight: 'Floor right',
}

const rad = (degrees: number) => (degrees * Math.PI) / 180
const deg = (radians: number) => (radians * 180) / Math.PI

/** How far the floor slants in the photo, in degrees, clockwise. */
export function floorSlant(mode: FloorMode, points: Points, straighten: number) {
  if (mode === 'straighten') return straighten
  if (mode === 'line' && points.floorLeft && points.floorRight) {
    const [a, b] =
      points.floorLeft.x <= points.floorRight.x
        ? [points.floorLeft, points.floorRight]
        : [points.floorRight, points.floorLeft]
    return deg(Math.atan2(b.y - a.y, b.x - a.x))
  }
  return 0
}

/** From hip to shoulder, along the floor and up from it. */
function trunk(hip: Point, shoulder: Point, slant: number) {
  const dx = shoulder.x - hip.x
  const dy = shoulder.y - hip.y
  const f = rad(slant)
  return {
    along: dx * Math.cos(f) + dy * Math.sin(f),
    up: dx * Math.sin(f) - dy * Math.cos(f),
  }
}

/** Without a choice: the way the shoulder leans, so never above 90°. */
export function guessFacing(hip: Point, shoulder: Point, slant: number): Facing {
  return trunk(hip, shoulder, slant).along >= 0 ? 'right' : 'left'
}

export function pancakeAngle(hip: Point, shoulder: Point, slant: number, facing: Facing) {
  const { along, up } = trunk(hip, shoulder, slant)
  return deg(Math.atan2(up, facing === 'right' ? along : -along))
}

/** The hip stays and the shoulder turns around it. */
export function turnTo(
  angle: number,
  hip: Point,
  shoulder: Point,
  slant: number,
  facing: Facing,
): Point {
  const length = Math.hypot(shoulder.x - hip.x, shoulder.y - hip.y)
  const along = Math.cos(rad(angle)) * length * (facing === 'right' ? 1 : -1)
  const up = Math.sin(rad(angle)) * length
  const f = rad(slant)
  return {
    x: hip.x + along * Math.cos(f) + up * Math.sin(f),
    y: hip.y + along * Math.sin(f) - up * Math.cos(f),
  }
}

/** The photo on the screen: which point is in the middle, how large, and turned how far. */
export interface View {
  width: number
  height: number
  centre: Point
  scale: number
  slant: number
}
export function toScreen(view: View, p: Point): Point {
  const f = rad(-view.slant)
  const dx = (p.x - view.centre.x) * view.scale
  const dy = (p.y - view.centre.y) * view.scale
  return {
    x: view.width / 2 + dx * Math.cos(f) - dy * Math.sin(f),
    y: view.height / 2 + dx * Math.sin(f) + dy * Math.cos(f),
  }
}
export function toPhoto(view: View, p: Point): Point {
  const f = rad(view.slant)
  const dx = (p.x - view.width / 2) / view.scale
  const dy = (p.y - view.height / 2) / view.scale
  return {
    x: view.centre.x + dx * Math.cos(f) - dy * Math.sin(f),
    y: view.centre.y + dx * Math.sin(f) + dy * Math.cos(f),
  }
}
export const photoTransform = (view: View) =>
  `translate(${view.width / 2} ${view.height / 2}) rotate(${-view.slant}) scale(${view.scale}) translate(${-view.centre.x} ${-view.centre.y})`
