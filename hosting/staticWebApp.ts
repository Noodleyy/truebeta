// What the two Azure sites get in place of `_headers` and `_redirects` (docs/deployment.md).
import { securityHeaders } from '../security-headers.ts'

const notIndexed = { 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-cache' }

/** The `staticwebapp.config.json` of a build of the app. */
export function appConfig() {
  return {
    globalHeaders: { ...securityHeaders, ...notIndexed },
    navigationFallback: { rewrite: '/index.html' },
    // Only these have a hash in their name. Everything else is asked for again, so updates arrive.
    routes: [
      { route: '/assets/*', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } },
    ],
    // With `nosniff`, a manifest needs its type.
    mimeTypes: { '.webmanifest': 'application/manifest+json' },
  }
}

/** A prototype is one HTML file with its scripts inside, which the app's CSP would block. */
export function prototypeConfig() {
  return { globalHeaders: notIndexed }
}
