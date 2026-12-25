import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import packageJson from './package.json' with { type: 'json' }
import { securityHeaders } from './security-headers.ts'
import { manifestFile, surfaces } from './src/app/surfaces.ts'

// The host reads these two files from the upload (docs/deployment.md).
const hostFiles: Plugin = {
  name: 'host-files',
  generateBundle() {
    const headers = Object.entries(securityHeaders).map(([name, value]) => `  ${name}: ${value}\n`)
    this.emitFile({ type: 'asset', fileName: '_headers', source: `/*\n${headers.join('')}` })
    this.emitFile({ type: 'asset', fileName: '_redirects', source: '/*    /index.html    200\n' })
  },
}

const manifest = {
  id: '/',
  start_url: '/',
  scope: '/',
  name: 'TrueBeta',
  short_name: 'TrueBeta',
  description: 'A private tracker for climbing-related training.',
  lang: 'en',
  display: 'standalone' as const,
  background_color: surfaces.sunset.light,
  theme_color: surfaces.sunset.light,
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}

// One more manifest for each other Palette and mode, with its own colours. The app points its
// manifest link at the one that fits (src/app/appearance.ts). The plugin makes the first one.
const otherManifests = (Object.keys(surfaces) as (keyof typeof surfaces)[])
  .flatMap((palette) =>
    (['light', 'dark'] as const).map((scheme) => ({
      fileName: manifestFile(palette, scheme),
      colour: surfaces[palette][scheme],
    })),
  )
  .filter(({ fileName }) => fileName !== 'manifest.webmanifest')

const moreManifests: Plugin = {
  name: 'more-manifests',
  generateBundle() {
    for (const { fileName, colour } of otherManifests) {
      const source = JSON.stringify({ ...manifest, background_color: colour, theme_color: colour })
      this.emitFile({ type: 'asset', fileName, source })
    }
  },
}

export default defineConfig(({ mode }) => ({
  base: '/',
  define: { __APP_VERSION__: JSON.stringify(packageJson.version) },
  plugins: [
    react(),
    // Not under Vitest: the compiler's memo-cache branches would count against the coverage gate.
    // Playwright tests the compiled build.
    mode !== 'test' && babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    hostFiles,
    moreManifests,
    VitePWA({
      // Never 'autoUpdate': that takes over during a Session (docs/first-run-install-update.md).
      registerType: 'prompt',
      // src/app/main.tsx registers it from the app's own bundle, as the CSP asks (ADR 0005).
      injectRegister: false,
      // `globPatterns` already has the icons.
      includeManifestIcons: false,
      workbox: {
        // The plugin adds its own manifest.webmanifest; the others have to be named here.
        globPatterns: [
          '**/*.{js,css,html,svg,png,woff2}',
          ...otherManifests.map(({ fileName }) => fileName),
        ],
        navigateFallback: 'index.html',
        // The first visit is offline-proof at once, also for chunks that load later.
        clientsClaim: true,
      },
      manifest,
    }),
  ],
  // The dev server sends no CSP: HMR injects inline styles (docs/deployment.md).
  preview: { headers: securityHeaders },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    // These tests drive the whole app: on a busy machine some take far longer than the 5 s default.
    testTimeout: 30_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/app/main.tsx',
        'src/domain-ui/routes.ts',
        'src/**/*.d.ts',
        'src/**/*.test.{ts,tsx}',
        'src/test/**',
      ],
      // The file is what CI puts in its job summary.
      reporter: ['text', 'text-summary', ['text-summary', { file: 'summary.txt' }]],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
}))
