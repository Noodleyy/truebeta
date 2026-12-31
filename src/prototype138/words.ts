/* eslint-disable */
// PROTOTYPE for ticket 138, throwaway. What the hint says.
import type { Range } from '../data/routines.ts'
import type { Mode } from './state.ts'
import { upperHalf, type Hint } from './rules.ts'

/** What it goes to, such as "Advanced tuck" or "12.5 kg". */
export const target = (h: Hint) =>
  h.step?.name ??
  (h.weight === undefined ? undefined : h.weight === 0 ? 'no weight' : `${h.weight} kg`)
export const title = (h: Hint) =>
  !h.up
    ? 'Go a bit easier?'
    : h.step
      ? 'Time for a harder step?'
      : h.weight !== undefined
        ? 'Time for more weight?'
        : 'Time to make it harder'
/** On the button. */
export const action = (h: Hint) =>
  h.step
    ? `Go ${h.up ? 'to' : 'back to'} ${h.step.name}`
    : h.weight === 0
      ? 'Take the weight off'
      : h.from.weight === 0
        ? `Add ${h.weight} kg`
        : `Go to ${h.weight} kg`
export const reason = (h: Hint) =>
  h.up ? `Last 2 times: ${h.done}` : `Below ${h.amount.min} the last 2 times: ${h.done}`

export const modeNames: Record<Mode, string> = {
  near: 'Near the top',
  every: 'Every set at the top',
  off: 'Off',
}
export function example(mode: Mode, range: Range, seconds: boolean) {
  const unit = seconds ? ' s' : ''
  if (mode === 'off') return 'No hints for this exercise in this routine.'
  if (mode === 'every' || range.min === range.max)
    return `Go up after ${range.max}${unit} in every set, twice in a row.`
  return `Go up after one set of ${range.max}${unit} and the others at least ${upperHalf(range)}${unit}, twice in a row.`
}
