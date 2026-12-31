/* eslint-disable */
// The move to the next Exercise, frozen at exact times. Usage: node freeze.mjs <base> <out prefix>
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
const [base, out] = process.argv.slice(2)
const b = await chromium.launch({ args: ['--mute-audio'] })
const ctx = await b.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' })
const p = await ctx.newPage()
p.setDefaultTimeout(8000)
await p.goto(`${base}/?go=deload&home=A`)
await p.getByText('Week 6 of 6').waitFor()
await p.waitForTimeout(1000)
await p.getByRole('button', { name: 'Start Hypertrophy 1' }).click()
await p.getByRole('button', { name: 'Log set' }).waitFor()
await p.waitForTimeout(800)
const cdp = await ctx.newCDPSession(p)
await p.evaluate(() => {
  const own = Document.prototype.startViewTransition
  const vt = () =>
    document.getAnimations().filter((a) => a.effect?.pseudoElement?.startsWith('::view-transition'))
  window.at = (t) =>
    vt().forEach((a) => {
      a.pause()
      a.currentTime = t
    })
  const watch = () => {
    const l = vt()
    if (l.length) {
      window.at(0)
      window.frozen = l.map((a) => a.effect.pseudoElement + ' ' + a.animationName)
    } else requestAnimationFrame(watch)
  }
  requestAnimationFrame(watch)
})
await p.getByRole('button', { name: 'Log set' }).click()
await p.waitForFunction(() => window.frozen)
console.log((await p.evaluate(() => window.frozen)).filter((x) => /old|new/.test(x)).join('\n'))
for (const t of [0, 30, 60, 100, 150, 220]) {
  await p.evaluate((x) => window.at(x), t)
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(`${out}-${String(t).padStart(3, '0')}.png`, Buffer.from(data, 'base64'))
}
await b.close()
