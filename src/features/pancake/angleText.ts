/** The range of a Pancake angle that can be typed. */
export const lowest = -45
export const highest = 150

/** With a real minus sign, whichever minus was typed. */
export const withMinus = (text: string) => text.replaceAll('-', '−')

/** The angle in a field: `undefined` when it is empty, `NaN` when it is not one. */
export function parseAngle(text: string): number | undefined {
  const typed = text.trim().replace('−', '-')
  if (!typed) return undefined
  const angle = /^-?\d+$/.test(typed) ? Number(typed) : NaN
  // `+ 0`: "-0" is 0.
  return angle >= lowest && angle <= highest ? angle + 0 : NaN
}
