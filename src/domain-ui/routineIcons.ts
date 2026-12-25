import {
  Dumbbell,
  Flame,
  Heart,
  Mountain,
  PersonStanding,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { RoutineIcon } from '../data/routineLook.ts'

/** None of these may be an icon that means an action elsewhere (docs/screens.md). */
export const routineIconLooks: Record<RoutineIcon, { Icon: LucideIcon; label: string }> = {
  power: { Icon: Zap, label: 'Power' },
  strength: { Icon: Dumbbell, label: 'Strength' },
  flexibility: { Icon: PersonStanding, label: 'Flexibility' },
  endurance: { Icon: Flame, label: 'Endurance' },
  climbing: { Icon: Mountain, label: 'Climbing' },
  favourite: { Icon: Heart, label: 'Heart' },
}
