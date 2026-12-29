// What the Azure sites get in place of `_headers` and `_redirects` (docs/deployment.md).
import { securityHeaders } from '../security-headers.ts'

// Every environment: not in search engines, and nothing kept without asking again.
const everywhere = { 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-cache' }

/** The `staticwebapp.config.json` of a build of the app. */
export function appConfig() {
  return {
    globalHeaders: { ...securityHeaders, ...everywhere },
    // A missing hashed file is an error, not the app.
    navigationFallback: { rewrite: '/index.html', exclude: ['/assets/*'] },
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
  const headers = Object.entries(securityHeaders).filter(
    ([name]) => name !== 'Content-Security-Policy',
  )
  return { globalHeaders: { ...Object.fromEntries(headers), ...everywhere } }
}

const prototypeIcons =
  '<link rel="icon" href="/icon.svg" type="image/svg+xml">' +
  '<link rel="icon" href="/icon-192.png" sizes="192x192" type="image/png">' +
  '<link rel="apple-touch-icon" href="/apple-touch-icon.png">'

/** The prototype with the icons of `hosting/icons/proto/`, for its tab and a shortcut to it. */
export function withPrototypeIcons(html: string) {
  const end = html.search(/<\/head>\s*<body/i)
  const at = end < 0 ? html.length : end
  return html.slice(0, at) + prototypeIcons + html.slice(at)
}
