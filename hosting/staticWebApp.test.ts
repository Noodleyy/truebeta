import { describe, expect, it } from 'vitest'
import { securityHeaders } from '../security-headers.ts'
import { appConfig, prototypeConfig, withPrototypeIcons } from './staticWebApp.ts'

describe('staticwebapp.config.json of the app', () => {
  it('sends the security headers of the live site, and keeps search engines out', () => {
    expect(appConfig().globalHeaders).toMatchObject({
      ...securityHeaders,
      'X-Robots-Tag': 'noindex',
    })
  })

  it('answers an unknown path with index.html', () => {
    expect(appConfig().navigationFallback).toMatchObject({ rewrite: '/index.html' })
  })

  // It would be cached for a year under the name of that file.
  it('does not answer a missing hashed file with index.html', () => {
    expect(appConfig().navigationFallback.exclude).toEqual(['/assets/*'])
  })

  it('caches only the hashed files for long', () => {
    // So index.html, the service worker and the manifests are asked for again every time.
    expect(appConfig().globalHeaders['Cache-Control']).toBe('no-cache')
    expect(appConfig().routes).toEqual([
      {
        route: '/assets/*',
        headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
      },
    ])
  })
})

describe('staticwebapp.config.json of a prototype', () => {
  it('lets its inline scripts run, and keeps search engines out', () => {
    const { 'Content-Security-Policy': csp, ...others } = securityHeaders
    expect(csp).toBeDefined()
    expect(prototypeConfig().globalHeaders).toEqual({
      ...others,
      'X-Robots-Tag': 'noindex',
      'Cache-Control': 'no-cache',
    })
  })
})

describe('the icons of a prototype', () => {
  const links =
    '<link rel="icon" href="/icon.svg" type="image/svg+xml">' +
    '<link rel="icon" href="/icon-192.png" sizes="192x192" type="image/png">' +
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">'

  // Last in the head, so that they win over icons of its own.
  it('are linked at the end of its head', () => {
    const html = '<!doctype html><html><head><title>P</title></head><body></body></html>'
    expect(withPrototypeIcons(html)).toBe(
      `<!doctype html><html><head><title>P</title>${links}</head><body></body></html>`,
    )
  })

  it('are not linked inside a script that only mentions the end of a head', () => {
    const script = '<script>const end = "</head>"</script>'
    const html = `<head>${script}</head>\n<body></body>`
    expect(withPrototypeIcons(html)).toBe(`<head>${script}${links}</head>\n<body></body>`)
  })

  it('are linked after a file without a head', () => {
    expect(withPrototypeIcons('<!doctype html><p>P</p>')).toBe(`<!doctype html><p>P</p>${links}`)
  })
})
