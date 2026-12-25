import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// The rules of docs/colours.md, on the values that ship. No screen test can see them: jsdom has no
// styles, and axe only checks text.
const css = readFileSync('src/app/index.css', 'utf8')
const [light, dark] = css.split('@media (prefers-color-scheme: dark)') as [string, string]

function colour(theme: string, name: string) {
  const value = new RegExp(`--color-${name}: (#[0-9a-f]{6});`).exec(theme)?.[1]
  if (!value) throw new Error(`No colour ${name}`)
  return value
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(one: string, other: string) {
  const [high, low] = [luminance(one), luminance(other)].sort((a, b) => b - a) as [number, number]
  return (high + 0.05) / (low + 0.05)
}

describe.each([
  ['light', light],
  ['dark', dark],
])('the Routine colours in %s', (_, theme) => {
  it.each([1, 2, 3, 4, 5, 6])('colour %i passes the contrast rules', (number) => {
    const of = (part: string) => colour(theme, `routine-${number}-${part}`)

    expect(contrast(of('on'), of('fill'))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(of('line'), colour(theme, 'surface'))).toBeGreaterThanOrEqual(3)
    expect(contrast(of('line'), colour(theme, 'card'))).toBeGreaterThanOrEqual(3)
  })
})
