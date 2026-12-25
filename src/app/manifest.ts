import { useEffect } from 'react'

// A manifest holds one set of colours, so the build has one for each (vite.config.ts).
const manifests = { light: '/manifest.webmanifest', dark: '/manifest-dark.webmanifest' }

/**
 * Points the manifest link at the file for the phone's light or dark setting, and keeps it there.
 * The browser takes the colours of the system bars from it (docs/first-run-install-update.md).
 * Returns how to stop. Does nothing without the link, which only the build adds.
 */
export function followColourSchemeInManifest() {
  const link = document.querySelector('link[rel="manifest"]')
  if (!link) return () => {}

  const dark = window.matchMedia('(prefers-color-scheme: dark)')
  const pointLink = () => link.setAttribute('href', dark.matches ? manifests.dark : manifests.light)
  pointLink()
  dark.addEventListener('change', pointLink)
  return () => dark.removeEventListener('change', pointLink)
}

// main.tsx has already pointed the link, early enough for Firefox. This does the same from within
// App, where the tests of the whole app can see it. Following twice does no harm.
export function useManifestForColourScheme() {
  useEffect(followColourSchemeInManifest, [])
}
