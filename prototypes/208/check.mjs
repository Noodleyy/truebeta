/* global process, console, performance, requestAnimationFrame, navigator */
// PROTOTYPE for ticket 208, throwaway. node prototypes/208/check.mjs <base url>: does it move, stop,
// turn and stand still with reduced motion, and how many frames does it make on a slowed CPU?
import { chromium } from '@playwright/test'
const base = process.argv[2]
const browser = await chromium.launch({ args: ['--mute-audio', '--enable-unsafe-swiftshader'] })
async function sheet(variant, options = {}) {
  const context = await browser.newContext({ viewport: { width: 412, height: 860 }, ...options })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  await page.goto(`${base}/pancake?variant=${variant}`)
  await page.getByRole('button', { name: 'How to: Pancake good morning' }).click()
  await page.waitForTimeout(1200)
  return { page, stage: page.locator('dialog .touch-pan-y') }
}
const same = async ({ page, stage }, wait, act) => {
  const before = await stage.screenshot()
  await act?.()
  await page.waitForTimeout(wait)
  return before.equals(await stage.screenshot())
}
for (const variant of process.argv[3] === 'offline' ? [] : ['A', 'B']) {
  const it = await sheet(variant)
  const { page, stage } = it
  console.log(variant, 'moves:', !(await same(it, 700)))
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.waitForTimeout(300)
  console.log(variant, 'stands still after Pause:', await same(it, 700))
  const box = await stage.boundingBox()
  const turned = await same(it, 200, async () => {
    await page.mouse.move(box.x + 200, box.y + 80)
    await page.mouse.down()
    await page.mouse.move(box.x + 280, box.y + 80, { steps: 4 })
    await page.mouse.up()
  })
  console.log(variant, 'turns by dragging:', !turned)
  await page.getByRole('button', { name: 'Play' }).click()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 })
  const frames = await page.evaluate(
    () =>
      new Promise((done) => {
        let count = 0
        const start = performance.now()
        const tick = () => {
          count++
          if (performance.now() - start < 3000) requestAnimationFrame(tick)
          else done(Math.round(count / 3))
        }
        requestAnimationFrame(tick)
      }),
  )
  console.log(variant, 'frames a second, CPU 6 times slower:', frames)
  const calm = await sheet(variant, { reducedMotion: 'reduce' })
  console.log(variant, 'stands still with reduced motion:', await same(calm, 700))
}
const requests = []
const offline = await browser.newContext({ viewport: { width: 412, height: 860 } })
const page = await offline.newPage()
await page.goto(`${base}/pancake?variant=A`)
await page.waitForFunction(() => navigator.serviceWorker.controller)
await page.waitForTimeout(2500)
await offline.setOffline(true)
await page.reload()
page.on('requestfailed', (each) => requests.push(each.url()))
await page.getByRole('button', { name: 'How to: Pancake good morning' }).click()
const drawn = await page
  .locator('dialog canvas')
  .waitFor({ timeout: 6000 })
  .then(
    () => true,
    () => false,
  )
console.log('three.js offline, canvas drawn:', drawn, requests)
await browser.close()
