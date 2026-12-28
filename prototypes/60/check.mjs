// Renders every sound offline and runs the short timers, in Firefox and Chromium.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
const { chromium, firefox } = createRequire(process.argv[2] + '/')('@playwright/test')
const html = readFileSync(new URL('index.html', import.meta.url))
const server = createServer((_, r) => r.setHeader('Content-Type', 'text/html').end(html)).listen(
  4960,
)
for (const type of [chromium, firefox]) {
  const browser = await type.launch({
    // Silent: this runs on somebody's PC.
    ...(type === firefox
      ? { firefoxUserPrefs: { 'media.volume_scale': '0.0' } }
      : { args: ['--mute-audio'] }),
  })
  const page = await browser.newPage({ viewport: { width: 412, height: 850 }, colorScheme: 'dark' })
  page.on('pageerror', (e) => console.log('ERROR', e.message))
  page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text()))
  await page.goto('http://localhost:4960')
  console.log(
    type.name(),
    await page.evaluate(async () => {
      const out = []
      for (const p of pairs)
        for (const kind of ['go', 'finished']) {
          const c = new OfflineAudioContext(1, 48000 * 2, 48000)
          const length = schedule(c, p[kind], 1, 0.03)
          const d = (await c.startRendering()).getChannelData(0)
          let peak = 0,
            sum = 0
          for (const v of d) {
            peak = Math.max(peak, Math.abs(v))
            sum += v * v
          }
          out.push(
            `${p.name} ${kind} ${length.toFixed(2)}s peak ${peak.toFixed(2)} rms ${Math.sqrt(sum / (length * 48000)).toFixed(2)}`,
          )
        }
      return out
    }),
  )
  for (const name of ['Rest, 15 s', 'Hold, 5 + 10 s']) {
    await page.getByRole('button', { name, exact: true }).click()
    await page.waitForTimeout(16500)
  }
  await page.getByRole('button', { name: 'Play one at random' }).click()
  await page.getByRole('button', { name: 'What was it?' }).click()
  console.log(await page.locator('#log').textContent())
  console.log(
    'overflow',
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  )
  await page.screenshot({ path: `${process.argv[3]}/${type.name()}.png`, fullPage: true })
  await browser.close()
}
server.close()
