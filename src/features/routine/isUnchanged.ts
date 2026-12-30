import type { Routine } from '../../data/routines.ts'

type Fields = Pick<Routine, 'name' | 'icon' | 'colour' | 'prescriptions'>

/** The same values, in any order of keys. A key that holds `undefined` counts as left out. */
function isSame(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return a === b
  const [left, right] = [a, b] as Record<string, unknown>[]
  const keys = new Set([...Object.keys(left!), ...Object.keys(right!)])
  return [...keys].every((key) => isSame(left![key], right![key]))
}

/** Whether saving the draft would leave the stored Routine as it is. */
export function isUnchanged(draft: Fields, stored: Routine) {
  // Outer spaces of the name are not stored.
  const name = draft.name === stored.name ? draft.name : draft.name.trim()
  return isSame(
    { ...draft, name },
    {
      name: stored.name,
      icon: stored.icon,
      colour: stored.colour,
      prescriptions: stored.prescriptions,
    },
  )
}
