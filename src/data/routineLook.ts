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

/**
 * The one used least among the Routines, the lowest number on a tie. Archived ones do not count;
 * the caller leaves out deleted ones.
 */
export function leastUsedColour(
  routines: { colour: RoutineColour; archived?: boolean }[],
): RoutineColour {
  const inUse = routines.filter((each) => !each.archived)
  const uses = (colour: RoutineColour) => inUse.filter((each) => each.colour === colour).length
  return routineColours.reduce<RoutineColour>(
    (least, colour) => (uses(colour) < uses(least) ? colour : least),
    1,
  )
}
