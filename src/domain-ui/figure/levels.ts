// Which muscles the figure shows in a pose, and how strongly.
import type { Pose } from './skeleton.ts'

/** A part of the body that a stretch is about. */
export type Zone = 'inner' | 'back' | 'spine' | 'seat' | 'hips' | 'shoulders'
type Kind = 'stretches' | 'works'
/** What is shown of each zone, and how much at this moment, from 0 to 1. */
export type Levels = Partial<Record<Zone, { kind: Kind; level: number }>>

export interface Zones {
  stretched: readonly Zone[]
  working: readonly Zone[]
}

/**
 * How much is in the pose: `deep` for what stretches and `active` for what works. A zone that does
 * both, such as the back that rounds going down and brings you up again, shows what it does more.
 * A pose with `rounding` stretches the back only by as much as that: a straight back is not stretched.
 */
export function levelsOf(
  { stretched, working }: Zones,
  { deep = 0, active = 0, rounding }: Pose,
): Levels {
  const levels: Levels = {}
  for (const zone of stretched)
    levels[zone] = { kind: 'stretches', level: zone === 'spine' ? (rounding ?? deep) : deep }
  for (const zone of working)
    if (!levels[zone] || active > levels[zone].level)
      levels[zone] = { kind: 'works', level: active }
  return levels
}
