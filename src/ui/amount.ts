/**
 * The number in an amount field, with a comma or a point for decimals. `undefined` when it is
 * empty or zero, which both mean none; `NaN` when it is not an amount.
 */
export function parseAmount(text: string, { whole = false } = {}): number | undefined {
  const typed = text.trim().replace(',', '.')
  if (!typed) return undefined
  if (!(whole ? /^\d+$/ : /^\d+(\.\d{1,2})?$/).test(typed)) return NaN
  return Number(typed) || undefined
}

/** The text after minus or plus. Stepping down to nothing empties the field. */
export function stepAmount(text: string, step: number): string {
  const next = Math.round(((parseAmount(text) || 0) + step) * 100) / 100
  return next > 0 ? String(next) : ''
}
