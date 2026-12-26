import type { Palette } from '../data/appearance.ts'

export type Scheme = 'light' | 'dark'

// `surface` and `card` of every Palette and mode (docs/colours.md), for what the stylesheet cannot
// colour: the system bars. The build reads these too (vite.config.ts).
export const surfaces = {
  sunset: { light: '#fbf5f7', dark: '#150c22' },
  pastel: { light: '#f8f8fb', dark: '#12131b' },
} as const satisfies Record<Palette, Record<Scheme, string>>

export const cards = {
  sunset: { light: '#ffffff', dark: '#231735' },
  pastel: { light: '#ffffff', dark: '#1e202c' },
} as const satisfies Record<Palette, Record<Scheme, string>>

/**
 * A manifest holds one set of colours, so there is a file for each Palette and mode. Firefox has
 * its own set: it colours the status bar with what colours the navigation bar in Chrome
 * (docs/first-run-install-update.md).
 */
export function manifestFile(palette: Palette, scheme: Scheme, firefox: boolean) {
  // Sunset keeps the names that installed apps already know.
  const parts = [
    'manifest',
    palette !== 'sunset' && palette,
    scheme === 'dark' && 'dark',
    firefox && 'firefox',
  ]
  return `${parts.filter(Boolean).join('-')}.webmanifest`
}

/** The colours in that file. */
export function manifestColours(palette: Palette, scheme: Scheme, firefox: boolean) {
  const surface = surfaces[palette][scheme]
  return {
    background_color: surface,
    theme_color: firefox ? surface : cards[palette][scheme],
  }
}
