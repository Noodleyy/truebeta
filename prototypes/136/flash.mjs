/* eslint-disable */
// How much of the check button is left on the way to the next Exercise, with the movement at a tenth of its speed.
// Usage: node flash.mjs <base> <out prefix>
import { chromium } from '@playwright/test'
const [base, out] = process.argv.slice(2)
const b = await chromium.launch({ args: ['--mute-audio'] })
const ctx = await b.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' })
const p = await ctx.newPage()
p.on('pageerror', (e) => console.log('ERR', e.message))
await p.goto(`${base}/?go=deload&home=A`)
p.setDefaultTimeout(8000)
await p.getByText('Week 6 of 6').waitFor()
await p.waitForTimeout(1000)
await p.getByRole('button', { name: 'Start Hypertrophy 1' }).click()
const check = p.getByRole('button', { name: 'Log set' })
await check.waitFor()
await p.waitForTimeout(800)
const box = await check.boundingBox()
const cdp = await ctx.newCDPSession(p)
await cdp.send('Animation.enable')
await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.1 })
await check.click()
await p.mouse.move(200, 300)
const seen = []
for (let i = 0; i < 14; i++) {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
  const shot = Buffer.from(data, 'base64')
  if (i % 3 === 0 && out)
    (await import('node:fs')).writeFileSync(`${out}-${String(i).padStart(2, '0')}.png`, shot)
  seen.push(data)
  await p.waitForTimeout(150)
}
const q = await b.newPage()
const colours = await q.evaluate(
  async ({ seen, x, y }) => {
    const list = []
    for (const s of seen) {
      const im = new Image()
      im.src = 'data:image/png;base64,' + s
      await im.decode()
      const c = new OffscreenCanvas(im.width, im.height).getContext('2d')
      c.drawImage(im, 0, 0)
      list.push([...c.getImageData(x, y, 1, 1).data].slice(0, 3).join(','))
    }
    return list
  },
  { seen, x: Math.round(box.x + 40), y: Math.round(box.y + box.height / 2) },
)
console.log('check button colour, frame by frame:', colours.join(' | '))
await b.close()
