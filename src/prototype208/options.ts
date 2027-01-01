// PROTOTYPE for ticket 208, throwaway. What the address chooses, for the checks.
/** It moves at once. `waits` is only for the checks. */
type Motion = 'plays' | 'waits'
type DumbbellWay = 'upright' | 'flat'
interface Options {
  motion: Motion
  /** On the knees, in the tailor's pose. */
  dumbbells: DumbbellWay
}
const asked = new URLSearchParams(location.search)
const pick = <T extends string>(from: readonly T[], name: string, otherwise: T) =>
  from.find((each) => each === asked.get(name)) ?? otherwise
const options: Options = {
  motion: pick(['plays', 'waits'], 'motion', 'plays'),
  dumbbells: pick(['upright', 'flat'], 'dumbbells', 'upright'),
}
export const flatDumbbells = () => options.dumbbells === 'flat'
export const useOptions = () => options
