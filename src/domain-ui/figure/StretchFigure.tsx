import { Pause, Play, RotateCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { IconButton } from '../../ui/Button.tsx'
import type { Player } from './player.ts'
import type { Figure } from './poses.ts'

/** The step, or the goal, that the figure shows or moves through. */
export type Shown = number | 'goal'

/** The figure that moves, with its buttons. It does what `plays` and `shown` say. */
export function StretchFigure({
  figure,
  plays,
  shown,
  onPlays,
  onStep,
  onUnable,
}: {
  figure: Figure
  plays: boolean
  shown: Shown
  onPlays: (plays: boolean) => void
  /** While it plays, which step it is in. */
  onStep: (step: number) => void
  onUnable: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const player = useRef<Player>(undefined)
  const [ready, setReady] = useState(false)
  const tell = useRef({ onStep, onUnable })
  useEffect(() => {
    tell.current = { onStep, onUnable }
  })

  useEffect(() => {
    let made: Player | undefined
    let gone = false
    const unable = () => tell.current.onUnable()
    // three.js is loaded only when a figure shows.
    import('./player.ts').then(({ createPlayer }) => {
      if (gone) return
      made = createPlayer(box.current!, figure, {
        onStep: (step) => tell.current.onStep(step),
        onLost: unable,
      })
      if (!made) return unable()
      player.current = made
      setReady(true)
    }, unable)
    return () => {
      gone = true
      made?.dispose()
      player.current = undefined
    }
  }, [figure])

  // While it plays, `shown` follows the figure, so only a change of what is asked counts.
  const from = useRef(shown)
  useEffect(() => {
    from.current = shown
  })
  const still = plays ? undefined : shown
  useEffect(() => {
    if (!ready) return
    if (still === undefined)
      player.current?.wish({
        plays: true,
        from: from.current === 'goal' ? 0 : from.current,
      })
    else
      player.current?.wish({
        plays: false,
        pose: still === 'goal' ? figure.goal!.pose : figure.stills[still]!,
      })
  }, [ready, still, figure])

  return (
    <div className="relative cursor-grab overflow-hidden rounded-hold-wide bg-surface active:cursor-grabbing">
      <div ref={box} role="img" aria-label={figure.picture} className="aspect-[320/220] w-full" />
      <div className="absolute bottom-1 left-1 flex">
        <IconButton
          name="Turn the figure"
          Icon={RotateCw}
          variant="quiet"
          onClick={() => player.current?.turnBy(45)}
        />
      </div>
      <div className="absolute right-1 bottom-1 flex">
        <IconButton
          name={plays ? 'Pause' : 'Play'}
          Icon={plays ? Pause : Play}
          variant="quiet"
          onClick={() => onPlays(!plays)}
        />
      </div>
    </div>
  )
}
