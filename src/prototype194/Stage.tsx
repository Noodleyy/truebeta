/* eslint-disable */
// PROTOTYPE for ticket 194, throwaway.
// Four ways to place the points on the photo: A a magnifier, B a handle beside the point, C a fixed cross,
// D the whole line at once.
import type { Inks, Ink, Pixels } from './ink.ts'
import { useInks } from './ink.ts'
import {
  type CSSProperties,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import {
  photoTransform,
  pointWords,
  toPhoto,
  toScreen,
  WIDTH,
  type Facing,
  type FloorMode,
  type Point,
  type PointName,
  type Points,
  type View,
} from './geometry.ts'

export interface StageProps {
  url: string
  ratio: number
  pixels: Pixels
  points: Points
  order: PointName[]
  selected: PointName | undefined
  floor: FloorMode
  slant: number
  facing: Facing | undefined
  onSelect: (name: PointName) => void
  onPoint: (name: PointName, point: Point) => void
}

const arrows: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/** The size of the box on the screen. */
function useBox(ratio: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const box = ref.current!
    const observer = new ResizeObserver(() => setWidth(box.clientWidth))
    observer.observe(box)
    setWidth(box.clientWidth)
    return () => observer.disconnect()
  }, [])
  const height = Math.round(Math.min(width * ratio, innerHeight * 0.52))
  return { ref, width, height }
}

const whole = (width: number, height: number, ratio: number, slant: number): View => ({
  width,
  height,
  slant,
  centre: { x: WIDTH / 2, y: (WIDTH * ratio) / 2 },
  scale: Math.min(width / WIDTH, height / (WIDTH * ratio)),
})

/** The colour of a group: `outlined` draws in it. */
const inkStyle = ({ core, edge }: Ink) => ({ '--ink': core, '--edge': edge }) as CSSProperties
const inkOf = (inks: Inks, name: PointName) =>
  inkStyle(name === 'hip' || name === 'shoulder' ? inks.body : inks.floor)

const outlined = (d: string, width = 2.5, dash?: string) => (
  <>
    <path
      d={d}
      fill="none"
      style={{ stroke: 'var(--edge)' }}
      strokeOpacity={0.75}
      strokeWidth={width + 3}
      strokeLinecap="round"
      strokeDasharray={dash}
    />
    <path
      d={d}
      fill="none"
      style={{ stroke: 'var(--ink)' }}
      strokeWidth={width}
      strokeLinecap="round"
      strokeDasharray={dash}
    />
  </>
)
const Cross = ({ x, y, size = 13 }: Point & { size?: number }) =>
  outlined(
    `M${x - size} ${y}h${size - 4}M${x + 4} ${y}h${size - 4}M${x} ${y - size}v${size - 4}M${x} ${y + 4}v${size - 4}`,
    1.5,
  )

function PhotoSvg({
  url,
  ratio,
  view,
  children,
}: {
  url: string
  ratio: number
  view: View
  children?: ReactNode
}) {
  return (
    <svg aria-hidden width={view.width} height={view.height} className="block">
      <g transform={photoTransform(view)}>
        <image href={url} width={WIDTH} height={WIDTH * ratio} preserveAspectRatio="none" />
      </g>
      {children}
    </svg>
  )
}

function Lines({
  view,
  points,
  slant,
  floor,
  facing,
  inks,
}: { view: View; inks: Inks } & Pick<StageProps, 'points' | 'slant' | 'floor' | 'facing'>) {
  const at = (p: Point) => toScreen(view, p)
  const { hip, shoulder, floorLeft, floorRight } = points
  const h = hip && at(hip)
  const s = shoulder && at(shoulder)
  // The floor as drawn on the screen: a photo that was turned has it level.
  const f = ((slant - view.slant) * Math.PI) / 180
  const side = facing === 'left' ? -1 : 1
  const end = h && { x: h.x + Math.cos(f) * 2000, y: h.y + Math.sin(f) * 2000 }
  const start = h && { x: h.x - Math.cos(f) * 2000, y: h.y - Math.sin(f) * 2000 }
  const arc = () => {
    if (!h || !s) return null
    const r = Math.min(44, Math.hypot(s.x - h.x, s.y - h.y) * 0.6)
    const from = { x: h.x + Math.cos(f) * r * side, y: h.y + Math.sin(f) * r * side }
    const length = Math.hypot(s.x - h.x, s.y - h.y) || 1
    const to = { x: h.x + ((s.x - h.x) / length) * r, y: h.y + ((s.y - h.y) / length) * r }
    const cross = (from.x - h.x) * (to.y - h.y) - (from.y - h.y) * (to.x - h.x)
    return outlined(`M${from.x} ${from.y}A${r} ${r} 0 0 ${cross > 0 ? 1 : 0} ${to.x} ${to.y}`)
  }
  return (
    <>
      <g style={inkStyle(inks.floor)}>
        {floor === 'straighten' &&
          [1, 2, 3, 4, 5, 6, 7].map((n) => (
            <path
              key={n}
              d={`M0 ${(view.height * n) / 8}H${view.width}`}
              stroke="#fff"
              strokeOpacity={0.7}
              strokeWidth={1}
            />
          ))}
        {floorLeft &&
          floorRight &&
          outlined(
            `M${at(floorLeft).x} ${at(floorLeft).y}L${at(floorRight).x} ${at(floorRight).y}`,
            2,
          )}
        {h && start && end && outlined(`M${start.x} ${start.y}L${end.x} ${end.y}`, 2, '9 10')}
      </g>
      <g style={inkStyle(inks.body)}>
        {h && s && outlined(`M${h.x} ${h.y}L${s.x} ${s.y}`, 3)}
        {arc()}
      </g>
    </>
  )
}

const where = (name: PointName, point: Point, ratio: number) =>
  `${pointWords[name]}, ${Math.round(point.x / 10)}% from the left and ${Math.round(point.y / ratio / 10)}% from the top. The arrow keys move it.`

const moved = (view: View, p: Point, dx: number, dy: number) => {
  const s = toScreen(view, p)
  return toPhoto(view, { x: s.x + dx, y: s.y + dy })
}

/** Small steps, for a finger that cannot be that exact and for who cannot drag. */
function Nudge({ word, onMove }: { word: string; onMove: (dx: number, dy: number) => void }) {
  return (
    <div
      role="group"
      aria-label={`Move ${word.toLowerCase()} in small steps`}
      className="flex gap-1"
    >
      {(
        [
          ['left', '←', -1, 0],
          ['up', '↑', 0, -1],
          ['down', '↓', 0, 1],
          ['right', '→', 1, 0],
        ] as const
      ).map(([name, sign, dx, dy]) => (
        <button
          key={name}
          type="button"
          aria-label={`${word} ${name}`}
          className="min-h-11 min-w-11 cursor-pointer rounded-hold-wide bg-fill text-lg font-bold"
          onClick={() => onMove(dx, dy)}
        >
          {sign}
        </button>
      ))}
    </div>
  )
}

function Chips({
  order,
  selected,
  points,
  onSelect,
}: Pick<StageProps, 'order' | 'selected' | 'points' | 'onSelect'>) {
  return (
    <div role="group" aria-label="Point" className="flex flex-wrap gap-1">
      {order.map((name) => (
        <button
          key={name}
          type="button"
          aria-pressed={selected === name}
          className="min-h-11 cursor-pointer rounded-hold-wide border-2 border-edge px-3 font-bold aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent"
          onClick={() => onSelect(name)}
        >
          {pointWords[name]}
          {points[name] ? '' : ' …'}
        </button>
      ))}
    </div>
  )
}

const frame = 'relative touch-none overflow-hidden rounded-hold-wide bg-fill select-none'

/** A: press on the photo; a magnifier in the corner shows what is under the finger. */
export function StageA(props: StageProps) {
  'use no memo'
  const { url, ratio, points, order, selected, slant, floor, onSelect, onPoint } = props
  const inks = useInks(props.pixels, points, props.floor, props.slant)
  const { ref, width, height } = useBox(ratio)
  const view = whole(width, height, ratio, floor === 'straighten' ? slant : 0)
  const grab = useRef<{ name: PointName; dx: number; dy: number; isNew: boolean }>(undefined)
  const [closeUp, setCloseUp] = useState<PointName>()
  const at = (event: PointerEvent) => {
    const box = ref.current!.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }
  const down = (event: PointerEvent) => {
    if (!event.isPrimary) return
    const p = at(event)
    const near = order
      .flatMap((name) => {
        const point = points[name]
        if (!point) return []
        const s = toScreen(view, point)
        return [{ name, dx: s.x - p.x, dy: s.y - p.y, far: Math.hypot(s.x - p.x, s.y - p.y) }]
      })
      .filter(({ far }) => far < 32)
      .sort((a, b) => a.far - b.far)[0]
    const name = near?.name ?? selected
    if (!name) return
    grab.current = { name, dx: near?.dx ?? 0, dy: near?.dy ?? 0, isNew: !points[name] }
    event.currentTarget.setPointerCapture(event.pointerId)
    if (!near) onPoint(name, toPhoto(view, p))
    if (near) onSelect(name)
    setCloseUp(name)
  }
  const move = (event: PointerEvent) => {
    const held = grab.current
    if (!held || !event.isPrimary) return
    const p = at(event)
    onPoint(held.name, toPhoto(view, { x: p.x + held.dx, y: p.y + held.dy }))
  }
  const up = () => {
    const held = grab.current
    grab.current = undefined
    setCloseUp(undefined)
    const next = held?.isNew && order.find((name) => name !== held.name && !points[name])
    if (next) onSelect(next)
  }
  const nudge = (name: PointName, dx: number, dy: number) => {
    const point = points[name]
    if (!point) return
    setCloseUp(name)
    onPoint(name, moved(view, point, dx, dy))
  }
  const shown = closeUp && points[closeUp]
  const s = shown && toScreen(view, shown)
  const lens = 144
  const lensView: View | undefined = shown && {
    width: lens,
    height: lens,
    slant: view.slant,
    centre: shown,
    scale: view.scale * 3,
  }
  return (
    <>
      <div
        ref={ref}
        className={`${frame} cursor-crosshair`}
        style={{ height }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        {width > 0 && (
          <PhotoSvg url={url} ratio={ratio} view={view}>
            <Lines {...props} view={view} inks={inks} />
            {order.map((name) => {
              const point = points[name]
              return (
                point && (
                  <g key={name} style={inkOf(inks, name)}>
                    <Cross {...toScreen(view, point)} />
                  </g>
                )
              )
            })}
          </PhotoSvg>
        )}
        {order.map((name) => {
          const point = points[name]
          if (!point) return null
          const p = toScreen(view, point)
          return (
            <button
              key={name}
              type="button"
              aria-label={where(name, point, ratio)}
              className="pointer-events-none absolute size-11 -translate-1/2 rounded-full"
              style={{ left: p.x, top: p.y }}
              onFocus={() => onSelect(name)}
              onBlur={() => setCloseUp(undefined)}
              onKeyDown={(event) => {
                const by = arrows[event.key]
                if (!by) return
                event.preventDefault()
                const step = event.shiftKey ? 10 : 1
                nudge(name, by[0] * step, by[1] * step)
              }}
            />
          )
        })}
        {lensView && s && (
          <div
            className={`pointer-events-none absolute top-2 overflow-hidden rounded-full border-4 border-(--ink) bg-fill outline-2 outline-(--edge) ${s.x > width / 2 ? 'left-2' : 'right-2'}`}
            style={inkOf(inks, closeUp!)}
          >
            <PhotoSvg url={url} ratio={ratio} view={lensView}>
              <g style={inkOf(inks, closeUp!)}>
                <Cross x={lens / 2} y={lens / 2} size={30} />
              </g>
            </PhotoSvg>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Chips {...props} />
        {selected && points[selected] && (
          <Nudge word={pointWords[selected]} onMove={(dx, dy) => nudge(selected, dx, dy)} />
        )}
      </div>
    </>
  )
}

/** B: both points are there from the start, each with a handle beside it to drag it by. */
export function StageB(props: StageProps) {
  'use no memo'
  const { url, ratio, points, order, selected, slant, floor, onSelect, onPoint } = props
  const inks = useInks(props.pixels, points, props.floor, props.slant)
  const { ref, width, height } = useBox(ratio)
  const view = whole(width, height, ratio, floor === 'straighten' ? slant : 0)
  const grab = useRef<{ name: PointName; dx: number; dy: number }>(undefined)
  useEffect(() => {
    const h = WIDTH * ratio
    const first: Record<PointName, Point> = {
      hip: { x: 380, y: h * 0.6 },
      shoulder: { x: 560, y: h * 0.4 },
      floorLeft: { x: 120, y: h * 0.8 },
      floorRight: { x: 880, y: h * 0.8 },
    }
    order.forEach((name) => points[name] || onPoint(name, first[name]))
  })
  const local = (event: { clientX: number; clientY: number }) => {
    const box = ref.current!.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }
  const handleAt = (p: Point) => ({ x: p.x, y: p.y + 62 > height - 20 ? p.y - 62 : p.y + 62 })
  return (
    <>
      <div
        ref={ref}
        className={frame}
        style={{ height }}
        onClick={(event) => {
          if (selected && !(event.target as HTMLElement).closest('button'))
            onPoint(selected, toPhoto(view, local(event)))
        }}
      >
        {width > 0 && (
          <PhotoSvg url={url} ratio={ratio} view={view}>
            <Lines {...props} view={view} inks={inks} />
            {order.map((name) => {
              const point = points[name]
              if (!point) return null
              const p = toScreen(view, point)
              const grip = handleAt(p)
              return (
                <g key={name} style={inkOf(inks, name)}>
                  {outlined(`M${p.x} ${p.y + Math.sign(grip.y - p.y) * 14}L${grip.x} ${grip.y}`, 2)}
                  <Cross {...p} />
                </g>
              )
            })}
          </PhotoSvg>
        )}
        {width > 0 &&
          order.map((name) => {
            const point = points[name]
            if (!point) return null
            const grip = handleAt(toScreen(view, point))
            return (
              <button
                key={name}
                type="button"
                aria-label={where(name, point, ratio)}
                className={`absolute grid size-12 -translate-1/2 cursor-grab touch-none place-items-center rounded-full border-3 border-(--edge) bg-(--ink) text-xs font-bold text-(--edge) active:cursor-grabbing ${selected === name ? 'outline-2 outline-(--ink)' : ''}`}
                style={{ ...inkOf(inks, name), left: grip.x, top: grip.y }}
                onFocus={() => onSelect(name)}
                onPointerDown={(event) => {
                  const p = local(event)
                  const s = toScreen(view, point)
                  grab.current = { name, dx: s.x - p.x, dy: s.y - p.y }
                  event.currentTarget.setPointerCapture(event.pointerId)
                  onSelect(name)
                }}
                onPointerMove={(event) => {
                  const held = grab.current
                  if (!held) return
                  const p = local(event)
                  onPoint(held.name, toPhoto(view, { x: p.x + held.dx, y: p.y + held.dy }))
                }}
                onPointerUp={() => (grab.current = undefined)}
                onPointerCancel={() => (grab.current = undefined)}
                onKeyDown={(event: KeyboardEvent) => {
                  const by = arrows[event.key]
                  if (!by) return
                  event.preventDefault()
                  const step = event.shiftKey ? 10 : 1
                  onPoint(name, moved(view, point, by[0] * step, by[1] * step))
                }}
              >
                {{ hip: 'Hip', shoulder: 'Shldr', floorLeft: 'Floor', floorRight: 'Floor' }[name]}
              </button>
            )
          })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Chips {...props} />
        {selected && points[selected] && (
          <Nudge
            word={pointWords[selected]}
            onMove={(dx, dy) => onPoint(selected, moved(view, points[selected]!, dx, dy))}
          />
        )}
      </div>
    </>
  )
}

/** C: one point at a time. The cross stands still and the photo moves and zooms under it. */
export function StageC(props: StageProps & { onDeselect: () => void }) {
  'use no memo'
  const { url, ratio, points, order, selected, slant, floor, onSelect, onPoint, onDeselect } = props
  const { ref, width, height: fitted } = useBox(ratio)
  const height = Math.max(fitted, Math.min(width, Math.round(innerHeight * 0.45)))
  const fit = whole(width, height, ratio, floor === 'straighten' ? slant : 0)
  const [zoom, setZoom] = useState(1)
  const [centre, setCentre] = useState<Point>()
  const pointers = useRef(new Map<number, Point>())
  const travelled = useRef(0)
  const view: View = selected
    ? { ...fit, centre: centre ?? fit.centre, scale: fit.scale * zoom }
    : fit
  const zoomBy = (by: number) => setZoom((now) => Math.min(8, Math.max(1, now * by)))
  useEffect(() => {
    const box = ref.current!
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      zoomBy(event.deltaY < 0 ? 1.2 : 1 / 1.2)
    }
    box.addEventListener('wheel', onWheel, { passive: false })
    return () => box.removeEventListener('wheel', onWheel)
  }, [])
  // A point that is there already opens close up.
  useEffect(() => {
    const point = selected && points[selected]
    setCentre(point)
    setZoom(point ? 3 : 1)
  }, [selected])
  const local = (event: PointerEvent) => {
    const box = ref.current!.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }
  const inside = (p: Point) => ({
    x: Math.min(WIDTH, Math.max(0, p.x)),
    y: Math.min(WIDTH * ratio, Math.max(0, p.y)),
  })
  const pan = (dx: number, dy: number) => setCentre(inside(moved(view, view.centre, dx, dy)))
  const set = () => {
    if (!selected) return
    onPoint(selected, view.centre)
    const next = order.find((name) => name !== selected && !points[name])
    if (next) onSelect(next)
    else onDeselect()
  }
  // The line follows the cross, so that it can be seen before it is set.
  const shown = selected && zoom > 1 ? { ...points, [selected]: view.centre } : points
  const inks = useInks(props.pixels, shown, props.floor, props.slant)
  return (
    <>
      <div
        ref={ref}
        className={`${frame} ${selected ? 'cursor-move' : ''}`}
        style={{ height }}
        tabIndex={selected ? 0 : -1}
        role="group"
        aria-label={
          selected
            ? `Photo under the cross for ${pointWords[selected].toLowerCase()}: ${Math.round(view.centre.x / 10)}% from the left and ${Math.round(view.centre.y / ratio / 10)}% from the top. The arrow keys move the cross, plus and minus zoom, Enter sets the point.`
            : 'Photo with the line'
        }
        onKeyDown={(event) => {
          const by = arrows[event.key]
          const step = event.shiftKey ? 10 : 1
          if (by) pan(by[0] * step, by[1] * step)
          else if (event.key === '+' || event.key === '=') zoomBy(1.5)
          else if (event.key === '-') zoomBy(1 / 1.5)
          else if (event.key === 'Enter') set()
          else return
          event.preventDefault()
        }}
        onPointerDown={(event) => {
          if (!selected) return
          event.currentTarget.setPointerCapture(event.pointerId)
          pointers.current.set(event.pointerId, local(event))
          travelled.current = pointers.current.size > 1 ? 99 : 0
        }}
        onPointerMove={(event) => {
          const before = pointers.current.get(event.pointerId)
          if (!before) return
          const now = local(event)
          const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1]
          travelled.current += Math.hypot(now.x - before.x, now.y - before.y)
          const share = other ? 0.5 : 1
          if (travelled.current > 6) pan((before.x - now.x) * share, (before.y - now.y) * share)
          if (other)
            zoomBy(
              Math.hypot(now.x - other.x, now.y - other.y) /
                Math.max(1, Math.hypot(before.x - other.x, before.y - other.y)),
            )
          pointers.current.set(event.pointerId, now)
        }}
        onPointerUp={(event) => {
          if (pointers.current.delete(event.pointerId) && travelled.current <= 6) {
            setCentre(inside(toPhoto(view, local(event))))
            if (zoom < 3) setZoom(3)
          }
        }}
        onPointerCancel={(event) => pointers.current.delete(event.pointerId)}
      >
        {width > 0 && (
          <PhotoSvg url={url} ratio={ratio} view={view}>
            <Lines {...props} points={shown} view={view} inks={inks} />
            {order.map((name) => {
              const point = points[name]
              return (
                point &&
                name !== selected && (
                  <g key={name} style={inkOf(inks, name)}>
                    <Cross {...toScreen(view, point)} size={9} />
                  </g>
                )
              )
            })}
            {selected && (
              <g style={inkOf(inks, selected)}>
                <Cross x={width / 2} y={height / 2} size={34} />
              </g>
            )}
          </PhotoSvg>
        )}
        {selected && (
          <div
            className="absolute right-2 bottom-2 flex gap-1"
            onPointerDown={(event) => event.stopPropagation()}
          >
            {(
              [
                ['Zoom out', '−', 1 / 1.5],
                ['Zoom in', '+', 1.5],
              ] as const
            ).map(([name, sign, by]) => (
              <button
                key={name}
                type="button"
                aria-label={name}
                className="size-11 cursor-pointer rounded-hold bg-card text-xl font-bold"
                onClick={() => zoomBy(by)}
                onKeyDown={(event) => event.stopPropagation()}
              >
                {sign}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Chips {...props} />
        {selected && <Nudge word="Cross" onMove={pan} />}
      </div>
      {selected && (
        <button
          type="button"
          className="min-h-12 cursor-pointer rounded-hold-wide bg-accent px-4 font-bold text-on-accent"
          onClick={set}
        >
          Set {pointWords[selected].toLowerCase()} here
        </button>
      )}
    </>
  )
}

/** The photo with its line, to look at only. */
export function StillPhoto(props: StageProps) {
  'use no memo'
  const { ref, width, height } = useBox(props.ratio)
  const view = whole(width, height, props.ratio, props.floor === 'straighten' ? props.slant : 0)
  const inks = useInks(props.pixels, props.points, props.floor, props.slant)
  return (
    <div ref={ref} className="overflow-hidden rounded-hold-wide bg-fill" style={{ height }}>
      {width > 0 && (
        <PhotoSvg url={props.url} ratio={props.ratio} view={view}>
          <Lines
            {...props}
            inks={inks}
            floor={props.floor === 'straighten' ? 'level' : props.floor}
            view={view}
          />
        </PhotoSvg>
      )}
    </div>
  )
}

const reach = 80
/** From a point on, away from the other end of its line, as far as fits in the box. */
function gripFor(point: Point, other: Point, width: number, height: number) {
  const length = Math.hypot(point.x - other.x, point.y - other.y) || 1
  const dx = (point.x - other.x) / length
  const dy = (point.y - other.y) / length
  let out = reach
  const fits = () => {
    const x = point.x + dx * out
    const y = point.y + dy * out
    return x > 24 && x < width - 24 && y > 24 && y < height - 24
  }
  while (out > 0 && !fits()) out -= 4
  return { x: point.x + dx * out, y: point.y + dy * out, out }
}
function farFromLine(p: Point, a: Point, b: Point) {
  const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1
  const t = Math.min(
    1,
    Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / length),
  )
  return Math.hypot(p.x - a.x - t * (b.x - a.x), p.y - a.y - t * (b.y - a.y))
}

/** D: the whole line lies on the photo. Drag it to move it, and turn it by a grip past either end. */
export function StageD(props: StageProps) {
  'use no memo'
  const { url, ratio, points, order, selected, slant, floor, onSelect, onPoint } = props
  const inks = useInks(props.pixels, points, props.floor, props.slant)
  const { ref, width, height } = useBox(ratio)
  const view = whole(width, height, ratio, floor === 'straighten' ? slant : 0)
  const lines: [PointName, PointName][] = [
    ['hip', 'shoulder'],
    ...(floor === 'line' ? [['floorLeft', 'floorRight'] as [PointName, PointName]] : []),
  ]
  const turning = useRef<{ name: PointName; out: number; dx: number; dy: number }>(undefined)
  const moving = useRef<{ line: [PointName, PointName] | undefined; last: Point; far: number }>(
    undefined,
  )
  useEffect(() => {
    const h = WIDTH * ratio
    const first: Record<PointName, Point> = {
      hip: { x: 380, y: h * 0.6 },
      shoulder: { x: 560, y: h * 0.4 },
      floorLeft: { x: 250, y: h * 0.85 },
      floorRight: { x: 750, y: h * 0.85 },
    }
    order.forEach((name) => points[name] || onPoint(name, first[name]))
  })
  const local = (event: { clientX: number; clientY: number }) => {
    const box = ref.current!.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }
  const onScreen = (name: PointName) => toScreen(view, points[name]!)
  const shown = width > 0 && order.every((name) => points[name])
  const ends = shown
    ? lines.flatMap(([a, b]) =>
        (
          [
            [a, b],
            [b, a],
          ] as const
        ).map(([name, other]) => {
          const point = onScreen(name)
          return { name, other, point, grip: gripFor(point, onScreen(other), width, height) }
        }),
      )
    : []
  const stop = () => {
    moving.current = undefined
  }
  return (
    <>
      <div
        ref={ref}
        className={`${frame} cursor-move`}
        style={{ height }}
        onPointerDown={(event) => {
          if (!shown || !event.isPrimary || (event.target as HTMLElement).closest('button')) return
          const p = local(event)
          const near = lines
            .map((line) => ({ line, far: farFromLine(p, onScreen(line[0]), onScreen(line[1])) }))
            .sort((a, b) => a.far - b.far)[0]!
          moving.current = { line: near.far < 32 ? near.line : undefined, last: p, far: 0 }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          const held = moving.current
          if (!held || !event.isPrimary) return
          const p = local(event)
          held.far += Math.hypot(p.x - held.last.x, p.y - held.last.y)
          if (held.line && held.far > 6)
            held.line.forEach((name) =>
              onPoint(name, moved(view, points[name]!, p.x - held.last.x, p.y - held.last.y)),
            )
          held.last = p
        }}
        onPointerUp={(event) => {
          const held = moving.current
          stop()
          // A tap places the chosen end, for who cannot drag.
          if (held && held.far <= 6 && selected) onPoint(selected, toPhoto(view, local(event)))
        }}
        onPointerCancel={stop}
      >
        {width > 0 && (
          <PhotoSvg url={url} ratio={ratio} view={view}>
            <Lines {...props} view={view} inks={inks} />
            {ends.map(({ name, point, grip }) => (
              <g key={name} style={inkOf(inks, name)}>
                {outlined(`M${point.x} ${point.y}L${grip.x} ${grip.y}`, 1.5)}
                <Cross {...point} />
              </g>
            ))}
          </PhotoSvg>
        )}
        {ends.map(({ name, other, grip }) => (
          <button
            key={name}
            type="button"
            aria-label={where(name, points[name]!, ratio)}
            className={`absolute grid size-12 -translate-1/2 cursor-grab touch-none place-items-center rounded-full border-3 border-(--edge) bg-(--ink) text-xs font-bold text-(--edge) active:cursor-grabbing ${selected === name ? 'outline-2 outline-(--ink)' : ''}`}
            style={{ ...inkOf(inks, name), left: grip.x, top: grip.y }}
            onFocus={() => onSelect(name)}
            onPointerDown={(event) => {
              const p = local(event)
              turning.current = { name, out: grip.out, dx: grip.x - p.x, dy: grip.y - p.y }
              event.currentTarget.setPointerCapture(event.pointerId)
              onSelect(name)
            }}
            onPointerMove={(event) => {
              const held = turning.current
              if (!held) return
              const p = local(event)
              const end = { x: p.x + held.dx, y: p.y + held.dy }
              const pivot = onScreen(other)
              const length = Math.hypot(end.x - pivot.x, end.y - pivot.y)
              // The grip is on the line, further out than the point: a longer lever than the body.
              const share = Math.max(20, length - held.out) / (length || 1)
              onPoint(
                name,
                toPhoto(view, {
                  x: pivot.x + (end.x - pivot.x) * share,
                  y: pivot.y + (end.y - pivot.y) * share,
                }),
              )
            }}
            onPointerUp={() => (turning.current = undefined)}
            onPointerCancel={() => (turning.current = undefined)}
            onKeyDown={(event: KeyboardEvent) => {
              const by = arrows[event.key]
              if (!by) return
              event.preventDefault()
              const step = event.shiftKey ? 10 : 1
              onPoint(name, moved(view, points[name]!, by[0] * step, by[1] * step))
            }}
          >
            {{ hip: 'Hip', shoulder: 'Shldr', floorLeft: 'Floor', floorRight: 'Floor' }[name]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Chips {...props} />
        {selected && points[selected] && (
          <Nudge
            word={pointWords[selected]}
            onMove={(dx, dy) => onPoint(selected, moved(view, points[selected]!, dx, dy))}
          />
        )}
      </div>
    </>
  )
}
