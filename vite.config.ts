import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { cpSync } from 'node:fs'
import { resolve } from 'node:path'
import { VitePWA } from 'vite-plugin-pwa'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import packageJson from './package.json' with { type: 'json' }
import { azureSite } from './hosting/sites.ts'
import { appConfig } from './hosting/staticWebApp.ts'
import { securityHeaders } from './security-headers.ts'
import { manifestColours, manifestFile, surfaces } from './src/app/surfaces.ts'

// The live host reads these two files from the upload (docs/deployment.md).
const hostFiles: Plugin = {
  name: 'host-files',
  generateBundle() {
    const headers = Object.entries(securityHeaders).map(([name, value]) => `  ${name}: ${value}\n`)
    this.emitFile({ type: 'asset', fileName: '_headers', source: `/*\n${headers.join('')}` })
    this.emitFile({ type: 'asset', fileName: '_redirects', source: '/*    /index.html    200\n' })
  },
}

// A build for one of the Azure sites: its own config for the host, and its own name and icons,
// so that it can be told apart from the live app on a phone.
function azureFiles({ name, icons }: NonNullable<ReturnType<typeof azureSite>>): Plugin {
  let outDir = ''
  return {
    name: 'azure-files',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    transformIndexHtml: (html) => ({
      html: html.replace('<title>TrueBeta</title>', `<title>${name}</title>`),
      tags: [{ tag: 'meta', attrs: { name: 'apple-mobile-web-app-title', content: name } }],
    }),
    generateBundle() {
      const source = JSON.stringify(appConfig(), null, 2)
      this.emitFile({ type: 'asset', fileName: 'staticwebapp.config.json', source })
    },
    // Over the files from public/, before the service worker takes their hashes.
    writeBundle() {
      cpSync(icons, outDir, { recursive: true })
    },
  }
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
  ...manifestColours('sunset', 'light', false),
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}

// One more manifest for each other Palette and mode, with its own colours, and all of them once more
// for Firefox. The app points its manifest link at the one that fits (src/app/appearance.ts). The
// plugin makes the first one.
const otherManifests = (Object.keys(surfaces) as (keyof typeof surfaces)[])
  .flatMap((palette) =>
    (['light', 'dark'] as const).flatMap((scheme) =>
      [false, true].map((firefox) => ({
        fileName: manifestFile(palette, scheme, firefox),
        colours: manifestColours(palette, scheme, firefox),
      })),
    ),
  )
  .filter(({ fileName }) => fileName !== 'manifest.webmanifest')

function moreManifests(base: typeof manifest): Plugin {
  return {
    name: 'more-manifests',
    generateBundle() {
      for (const { fileName, colours } of otherManifests) {
        const source = JSON.stringify({ ...base, ...colours })
        this.emitFile({ type: 'asset', fileName, source })
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const site = azureSite(mode)
  const appManifest = site ? { ...manifest, name: site.name, short_name: site.name } : manifest
  return {
    base: '/',
    define: { __APP_VERSION__: JSON.stringify(packageJson.version) },
    plugins: [
      react(),
      // Not under Vitest: the compiler's memo-cache branches would count against the coverage gate.
      // Playwright tests the compiled build.
      mode !== 'test' && babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
      site ? azureFiles(site) : hostFiles,
      moreManifests(appManifest),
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
          // A text file in the build, such as the licences, is not a screen of the app.
          navigateFallbackDenylist: [/\.txt$/],
          // The first visit is offline-proof at once, also for chunks that load later.
          clientsClaim: true,
        },
        manifest: appManifest,
      }),
    ],
    // The dev server sends no CSP: HMR injects inline styles (docs/deployment.md).
    preview: { headers: securityHeaders },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}', 'hosting/**/*.test.ts'],
      setupFiles: ['src/test/setup.ts'],
      // One zone with daylight saving time, so that days and clock changes are the same everywhere.
      env: { TZ: 'Europe/Amsterdam' },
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
  }
})
