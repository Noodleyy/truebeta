/* global process, console, document */
// PROTOTYPE for ticket 206, throwaway. node prototypes/206-shots.mjs <base url> <folder>: goes through
// the three versions, side by side, and takes pictures.
import { chromium } from '@playwright/test'
const [base, folder] = process.argv.slice(2)
const browser = await chromium.launch({ args: ['--mute-audio', '--enable-unsafe-swiftshader'] })
async function run(name, v, s, act, options = {}) {
  const context = await browser.newContext({ viewport: { width: 412, height: 860 }, ...options })
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  page.on('pageerror', (e) => console.log(name, 'ERROR', String(e)))
  page.on('console', (m) => m.type() === 'error' && console.log(name, 'ERROR', m.text()))
  const shot = async (at, fullPage = true) => {
    await page.waitForTimeout(700)
    await page.screenshot({ path: `${folder}/${name}-${at}.png`, fullPage })
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    if (wide > 0) console.log(name, at, 'too wide by', wide)
  }
  try {
    await page.goto(`${base}/pancake${s === 'again' ? '' : '/plan'}?v=${v}&s=${s}`)
    await page.getByRole('heading', { level: 1 }).waitFor()
    await act(page, shot)
    console.log(name, 'ok')
  } catch (e) {
    console.log(name, 'FAILED', String(e).slice(0, 400))
    await shot('failed').catch(() => {})
  }
  await context.close()
}
const button = (page, name) => page.getByRole('button', { name, exact: true }).click()
const pick = async (page, name) => {
  // A sheet slides up first, and `force` would not wait for it.
  await page.waitForTimeout(600)
  await page.getByRole('radio', { name }).first().check({ force: true })
}
/** Where the page is, after it has scrolled by itself. */
const settled = async (page) => {
  await page.waitForTimeout(1500)
  return page.evaluate(() => Math.round(document.scrollingElement.scrollTop))
}
const flow = {
  D: async (page, shot) => {
    await shot('1-first', false)
    await button(page, 'No')
    const first = await settled(page)
    await shot('2-second', false)
    await button(page, 'Forward, not to the floor')
    const second = await settled(page)
    await shot('3-end', false)
    await shot('4-all')
    console.log('scrolled to', first, 'and', second)
    if (!(first > 100 && second > first)) throw new Error('it did not scroll along')
    await button(page, 'Save my plan')
    await page.getByRole('heading', { level: 1, name: 'Pancake' }).waitFor()
  },
  A: async (page, shot) => {
    await shot('1-empty')
    await pick(page, /^No$/)
    await pick(page, /^Forward/)
    await shot('2-answered')
    await button(page, 'Another stretch for Legs')
    await shot('3-sheet', false)
    await pick(page, /^Drop stance/)
    await button(page, 'Done')
    await page.getByRole('switch').click({ force: true })
    if (!(await page.getByRole('switch').isChecked())) throw new Error('the switch stayed off')
    await button(page, 'Save my plan')
    await shot('4-page')
    await button(page, 'Another stretch for Finish')
    await pick(page, /^Single-leg/)
    await button(page, 'Done')
    await shot('5-swapped')
    await button(page, 'Undo')
    await page.getByText('Standing pancake hang').waitFor()
  },
  B: async (page, shot) => {
    await pick(page, /^No$/)
    await shot('1-legs')
    await button(page, 'Next')
    await pick(page, /^Forward/)
    await shot('2-main')
    await button(page, 'Next')
    await shot('3-finish')
    await button(page, 'Next')
    await shot('4-loosen')
    await button(page, 'Next')
    await shot('5-plan')
    await page.goBack()
    await page.getByRole('heading', { level: 2, name: 'Loosen up' }).waitFor()
    await page.goForward()
    await button(page, 'Save my plan')
  },
  C: async (page, shot) => {
    await shot('1-empty')
    await pick(page, /^No$/)
    await pick(page, /^Forward/)
    if (await page.getByRole('button', { name: 'See my plan' }).count())
      await button(page, 'See my plan')
    await shot('2-plan')
    await page.getByRole('button', { name: /^Main stretch/ }).click()
    await shot('3-open')
    await button(page, 'Save my plan')
  },
}
const again = async (page, shot) => {
  await shot('1-page')
  await button(page, 'Make your plan again')
  await shot('2-making')
}
const wide = { viewport: { width: 1280, height: 800 } }
await Promise.all([
  run('A', 'A', 'new', flow.A),
  run('B', 'B', 'new', flow.B),
  run('C', 'C', 'new', flow.C),
])
await Promise.all([
  run('A-again', 'A', 'again', again),
  run('A-wide', 'A', 'new', flow.A, { ...wide, colorScheme: 'dark' }),
  run('C-wide', 'C', 'new', flow.C, wide),
])
const small = { viewport: { width: 360, height: 640 }, reducedMotion: 'reduce' }
const measured = async (page, shot) => {
  await button(page, 'Yes')
  await settled(page)
  await shot('1-filled-in', false)
  await button(page, 'That’s right, go on')
  await settled(page)
  await shot('2-end', false)
}
await Promise.all([
  run('D', 'D', 'new', flow.D),
  run('D-wide', 'D', 'new', flow.D, { ...wide, colorScheme: 'dark' }),
  run('D-small', 'D', 'new', flow.D, small),
  run('D-measured', 'D', 'measured', measured),
])
await browser.close()
