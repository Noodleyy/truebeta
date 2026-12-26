import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { cards, surfaces } from './surfaces.ts'

// The rules of docs/colours.md, on the values that ship. No screen test can see them: jsdom has no
// styles, and axe only checks text.
const css = readFileSync('src/app/index.css', 'utf8')
const [sunset, pastel] = css.split(":root[data-palette='pastel']") as [string, string]

function colour(palette: 'sunset' | 'pastel', scheme: 'light' | 'dark', name: string) {
  const block = palette === 'sunset' ? sunset : pastel
  const values = new RegExp(
    `--color-${name}: light-dark\\((#[0-9a-f]{6}), (#[0-9a-f]{6})\\);`,
  ).exec(block)
  const value = values?.[scheme === 'light' ? 1 : 2]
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

it('has the same colours for the bars before the app runs', () => {
  const script = readFileSync('public/appearance.js', 'utf8')

  for (const [palette, { light, dark }] of Object.entries(surfaces)) {
    expect(script).toContain(`${palette}: { light: '${light}', dark: '${dark}' }`)
  }
})

/** `share` of one colour over another, as `color-mix` in sRGB does. */
function mix(one: string, other: string, share: number) {
  const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16)
  const channels = [1, 3, 5].map((at) =>
    Math.round(channel(one, at) * share + channel(other, at) * (1 - share))
      .toString(16)
      .padStart(2, '0'),
  )
  return `#${channels.join('')}`
}

describe.each([
  ['sunset', 'light'],
  ['sunset', 'dark'],
  ['pastel', 'light'],
  ['pastel', 'dark'],
] as const)('the colours of %s in %s', (palette, scheme) => {
  const of = (name: string) => colour(palette, scheme, name)

  it.each([1, 2, 3, 4, 5, 6])('Routine colour %i passes the contrast rules', (number) => {
    const part = (name: string) => of(`routine-${number}-${name}`)

    expect(contrast(part('on'), part('fill'))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(part('line'), of('surface'))).toBeGreaterThanOrEqual(3)
    expect(contrast(part('line'), of('card'))).toBeGreaterThanOrEqual(3)
  })

  it('has readable text, and controls that stand out', () => {
    for (const background of [of('surface'), of('card')]) {
      for (const text of ['text', 'muted', 'danger']) {
        expect(contrast(of(text), background), text).toBeGreaterThanOrEqual(4.5)
      }
      for (const line of ['edge', 'accent']) {
        expect(contrast(of(line), background), line).toBeGreaterThanOrEqual(3)
      }
    }
    expect(contrast(of('text'), of('fill'))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(of('on-accent'), of('accent'))).toBeGreaterThanOrEqual(4.5)
  })

  it.each([1, 2, 3])('timer colour %i has readable text on an empty Set', (number) => {
    const block = palette === 'sunset' ? sunset : pastel
    const routine = new RegExp(
      `--color-trio-${number}-fill: var\\(--color-routine-(\\d)-fill\\);`,
    ).exec(block)?.[1]
    // An empty Set has 20% of the colour over the screen, under `text` (docs/colours.md).
    const tint = mix(of(`routine-${routine}-fill`), of('surface'), 0.2)

    expect(contrast(of('text'), tint)).toBeGreaterThanOrEqual(4.5)
  })

  // Under a mouse and while pressed, a clickable gets this share of its own text colour over it
  // (docs/ui.md). Nothing clickable lies on `bg`.
  const shadeShare = (which: string) =>
    Number(
      new RegExp(`--${which}-shade: color-mix\\(in srgb, currentColor (\\d+)%`).exec(css)?.[1],
    ) / 100
  // While pressed, what is quieter inside a clickable is drawn in `text`, and `danger` leans to it.
  const quietWhilePressed = /:active > \* \{\s*--color-muted: var\(--color-text\);/.test(css)
  const leaning = /color-mix\(in srgb, var\(--color-danger\) (\d+)%, var\(--color-text\)\)/.exec(
    css,
  )
  const dangerKept = Number(leaning?.[1] ?? 100) / 100

  it.each(['hover', 'press'])('keeps text readable under the %s shade', (which) => {
    const share = shadeShare(which)
    const pressed = which === 'press'
    const readable = (text: string, shade: string, background: string, name: string) =>
      expect(contrast(text, mix(shade, background, share)), name).toBeGreaterThanOrEqual(4.5)
    const drawn = (text: string) =>
      pressed && text === 'danger' ? mix(of('danger'), of('text'), dangerKept) : of(text)

    for (const background of ['surface', 'card', 'fill']) {
      for (const text of ['text', 'muted', 'danger']) {
        const name = `${text} on ${background}`
        // The shade has the colour of the clickable: its own, or `text` around a quieter line.
        readable(drawn(text), drawn(text), of(background), name)
        const inside = pressed && quietWhilePressed && text === 'muted' ? 'text' : text
        readable(drawn(inside), of('text'), of(background), name)
      }
    }
    readable(of('on-accent'), of('on-accent'), of('accent'), 'on accent')
    for (const number of [1, 2, 3, 4, 5, 6]) {
      const [on, fill] = [of(`routine-${number}-on`), of(`routine-${number}-fill`)]
      readable(on, on, fill, `on Routine colour ${number}`)
    }
  })

  it('gives the system bars the colours of the screen and the tab bar', () => {
    expect(surfaces[palette][scheme]).toBe(of('surface'))
    expect(cards[palette][scheme]).toBe(of('card'))
  })
})
