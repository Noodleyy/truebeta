/* global process, console, performance, requestAnimationFrame */
// PROTOTYPE for ticket 208, throwaway. node prototypes/208/check-d.mjs <base url>: does variant D
// move from step to step, and not with reduced motion?
import { chromium } from '@playwright/test'
const base = process.argv[2]
const browser = await chromium.launch({ args: ['--mute-audio', '--enable-unsafe-swiftshader'] })
async function sheet(options = {}, name = 'Pancake good morning', query = 'motion=waits') {
  const context = await browser.newContext({ viewport: { width: 412, height: 860 }, ...options })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => console.log('ERROR', String(e)))
  page.on('console', (m) => m.type() === 'error' && console.log('ERROR', m.text()))
  await page.goto(`${base}/pancake?${query}`)
  await page.getByRole('button', { name: `How to do ${name}` }).click()
  await page.locator('dialog canvas').waitFor()
  await page.waitForTimeout(900)
  return page
}
/** How many different pictures there are in the time after an action. */
async function pictures(page, act) {
  const canvas = page.locator('dialog canvas')
  const seen = new Set([(await canvas.screenshot()).toString('base64')])
  await act()
  const end = performance.now() + 2200
  let last
  while (performance.now() < end) {
    last = (await canvas.screenshot()).toString('base64')
    seen.add(last)
  }
  const still = (await canvas.screenshot()).toString('base64') === last
  return `${seen.size} different pictures, then ${still ? 'still' : 'still moving'}`
}
const step = (page, name) => () => page.getByRole('button', { name }).click()
await Promise.all([
  (async () => {
    const page = await sheet()
    console.log('step 1 to 2:', await pictures(page, step(page, /^Show step 2/)))
    console.log('step 2 to 3:', await pictures(page, step(page, /^Show step 3/)))
    console.log('step 3 to the goal:', await pictures(page, step(page, /^The goal/)))
    console.log('Turn:', await pictures(page, step(page, 'Turn the figure')))
  })(),
  (async () => {
    const page = await sheet({ reducedMotion: 'reduce' })
    console.log('reduced motion, step 1 to 2:', await pictures(page, step(page, /^Show step 2/)))
  })(),
])
const page = await sheet({}, "Tailor's pose", 'motion=plays')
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
console.log('frames a second while it plays, CPU 6 times slower:', frames)
for (const figure of ['1', '2', '3', '4', '5']) {
  const each = await sheet({}, 'Pancake good morning', `motion=waits&figure=${figure}`)
  console.log(`figure ${figure}, step 1 to 2:`, await pictures(each, step(each, /^Show step 2/)))
}
const five = await (await browser.newContext({ viewport: { width: 412, height: 860 } })).newPage()
five.on('pageerror', (e) => console.log('ERROR', String(e)))
five.on('console', (m) => m.type() === 'error' && console.log('ERROR', m.text()))
await five.goto(`${base}/pancake/figures`)
await five.locator('canvas').nth(4).waitFor()
await five.getByRole('button', { name: 'Play' }).click()
console.log(
  'five at once, not slowed down, frames a second:',
  await five.evaluate(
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
  ),
)
await browser.close()
