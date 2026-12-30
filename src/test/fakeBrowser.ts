import { vi } from 'vitest'

export const agents = {
  chrome: 'Mozilla/5.0 (Linux; Android 10; K) Chrome/140.0 Mobile Safari/537.36',
  firefoxAndroid: 'Mozilla/5.0 (Android 16; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0',
  firefoxDesktop: 'Mozilla/5.0 (Windows NT 10.0; rv:140.0) Gecko/20100101 Firefox/140.0',
  iPhone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Safari/604.1',
  // Since iPadOS 13 an iPad says it is a Mac.
  iPad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15',
}

/** The browser an athlete uses, which jsdom is not. */
export function fakeBrowser({
  userAgent = agents.chrome,
  installed = false,
  touchPoints = 0,
} = {}) {
  vi.stubGlobal('navigator', { userAgent, maxTouchPoints: touchPoints })
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: installed && query === '(display-mode: standalone)',
  }))
}
