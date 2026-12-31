/** Our own keys, not the library's names: a renamed icon there never touches the data. */
export const routineIcons = [
  'power',
  'strength',
  'flexibility',
  'endurance',
  'climbing',
  'favourite',
] as const

export type RoutineIcon = (typeof routineIcons)[number]

export const defaultRoutineIcon: RoutineIcon = 'strength'

/** A number, never a colour value or name, so the palette can change (docs/colours.md). */
export const routineColours = [1, 2, 3, 4, 5, 6] as const

export type RoutineColour = (typeof routineColours)[number]

type Coloured = { colour: RoutineColour; archived?: boolean }

/**
 * Every Routine colour, the one used least among the Routines first, the lowest number first on a
 * tie. Archived ones do not count; the caller leaves out deleted ones.
 */
export function coloursByUse(routines: Coloured[]): RoutineColour[] {
  const inUse = routines.filter((each) => !each.archived)
  const uses = (colour: RoutineColour) => inUse.filter((each) => each.colour === colour).length
  return [...routineColours].sort((a, b) => uses(a) - uses(b))
}

export const leastUsedColour = (routines: Coloured[]): RoutineColour => coloursByUse(routines)[0]!
