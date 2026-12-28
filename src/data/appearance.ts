// The Palette and the mode: device-only state, they are not in the Export file.
import { deviceChoice } from './deviceChoice.ts'

export const palettes = ['sunset', 'pastel'] as const
export const modes = ['system', 'light', 'dark'] as const
export type Palette = (typeof palettes)[number]
export type Mode = (typeof modes)[number]

// public/appearance.js reads the same keys, before the first paint.
const palette = deviceChoice('palette', palettes)
const mode = deviceChoice('mode', modes)

export const readPalette = palette.read
export const readMode = mode.read
export const choosePalette = palette.choose
export const chooseMode = mode.choose
export const usePalette = palette.useValue
export const useMode = mode.useValue
