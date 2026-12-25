import type { Palette } from '../data/appearance.ts'

export type Scheme = 'light' | 'dark'

// `surface` of every Palette and mode (docs/colours.md), for what the stylesheet cannot colour: the
// system bars. The build reads this too (vite.config.ts).
export const surfaces = {
  sunset: { light: '#fbf5f7', dark: '#150c22' },
  pastel: { light: '#f8f8fb', dark: '#12131b' },
} as const satisfies Record<Palette, Record<Scheme, string>>

/** A manifest holds one set of colours, so there is a file for each Palette and mode. */
export function manifestFile(palette: Palette, scheme: Scheme) {
  // Sunset keeps the names that installed apps already know.
  const parts = ['manifest', palette !== 'sunset' && palette, scheme === 'dark' && 'dark']
  return `${parts.filter(Boolean).join('-')}.webmanifest`
}
