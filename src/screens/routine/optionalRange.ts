import type { Range } from '../../data/routines.ts'
import { parseAmount } from '../../ui/amount.ts'

/** What is typed for a range that may be left out altogether. */
export interface RangeText {
  from: string
  to: string
}

export function toRangeText(range: Range | undefined): RangeText {
  return { from: String(range?.min ?? ''), to: String(range?.max ?? '') }
}

/** One filled end makes a single number, and nothing above zero is no range. `problem` says why the range cannot be stored. */
export function readRange(
  text: RangeText,
  options?: { whole?: boolean },
): { range?: Range; problem?: 'not a number' | 'reversed' } {
  const from = parseAmount(text.from, options)
  const to = parseAmount(text.to, options)
  if (Number.isNaN(from) || Number.isNaN(to)) return { problem: 'not a number' }
  const min = from ?? to
  const max = to ?? from
  if (min === undefined || max === undefined) return {}
  if (min > max) return { problem: 'reversed' }
  return max > 0 ? { range: { min, max } } : {}
}
