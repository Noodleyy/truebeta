import { useEffect } from 'react'
import { readMode, readPalette } from '../data/appearance.ts'
import { onDeviceChoice } from '../data/deviceChoice.ts'
import { manifestFile, surfaces } from './surfaces.ts'

/**
 * Keeps the page in the chosen Palette and mode: the attributes that the stylesheet reads, and the
 * manifest link and theme colours, from which the browser colours the system bars
 * (docs/first-run-install-update.md). Returns how to stop.
 */
export function followAppearance() {
  // Only the build adds the link, and without it there are no bars to colour.
  const link = document.querySelector('link[rel="manifest"]')
  const firefox = navigator.userAgent.includes('Firefox/')
  const phone = link ? window.matchMedia('(prefers-color-scheme: dark)') : undefined

  const apply = () => {
    const palette = readPalette()
    const mode = readMode()
    Object.assign(document.documentElement.dataset, { palette, mode })
    if (!link || !phone) return

    const chosen = mode === 'system' ? undefined : mode
    const shown = chosen ?? (phone.matches ? 'dark' : 'light')
    link.setAttribute('href', `/${manifestFile(palette, shown, firefox)}`)
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      const scheme = meta.getAttribute('media')?.includes('dark') ? 'dark' : 'light'
      meta.setAttribute('content', surfaces[palette][chosen ?? scheme])
    }
  }

  apply()
  phone?.addEventListener('change', apply)
  const stop = onDeviceChoice(apply)
  return () => {
    phone?.removeEventListener('change', apply)
    stop()
  }
}

// main.tsx already follows, early enough for Firefox. This does the same from within App, where the
// tests of the whole app can see it. Following twice does no harm.
export function useAppearanceOnPage() {
  useEffect(followAppearance, [])
}
