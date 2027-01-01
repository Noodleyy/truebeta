import type { BuiltInPlan } from '../data/builtInPlans.ts'

/** Such as "6 weeks · 4 workouts a week". */
export const describePlanSize = ({ weeks, routines }: BuiltInPlan) =>
  `${weeks} weeks · ${routines.length} workouts a week`
