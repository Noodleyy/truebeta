import { describe, expect, it } from 'vitest'
import { securityHeaders } from '../security-headers.ts'
import { appConfig } from './staticWebApp.ts'

describe('staticwebapp.config.json of the app', () => {
  it('sends the security headers of the live site, and keeps search engines out', () => {
    expect(appConfig().globalHeaders).toMatchObject({
      ...securityHeaders,
      'X-Robots-Tag': 'noindex',
    })
  })

  it('answers an unknown path with index.html', () => {
    expect(appConfig().navigationFallback).toEqual({ rewrite: '/index.html' })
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
