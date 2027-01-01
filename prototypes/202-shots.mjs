/* global process, console, document */
// PROTOTYPE for ticket 202, throwaway. node prototypes/202-shots.mjs <base url> <folder> [only]
import { chromium } from '@playwright/test'
const [base, folder, only] = process.argv.slice(2)
const browser = await chromium.launch({ args: ['--mute-audio', '--enable-unsafe-swiftshader'] })
const jobs = []
const run = (name, path, act, options = {}) => jobs.push({ name, path, act, options })
async function go({ name, path, act, options }) {
  const context = await browser.newContext({ viewport: { width: 412, height: 860 }, ...options })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => console.log(name, 'ERROR', String(e)))
  page.on(
    'console',
    (m) => m.type() === 'error' && console.log(name, 'ERROR', m.text().split('\n')[0]),
  )
  const shot = async (at, fullPage = true) => {
    await page.waitForTimeout(600)
    await page.screenshot({ path: `${folder}/${name}-${at}.png`, fullPage })
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    if (wide > 0) console.log(name, at, 'too wide by', wide)
  }
  try {
    await page.goto(`${base}${path}`)
    await page.getByRole('heading', { level: 1 }).waitFor()
    await page.waitForTimeout(700)
    await act(page, shot)
    if (await page.getByText('Unexpected Application Error').count()) throw new Error('it broke')
    console.log(name, 'ok')
  } catch (e) {
    console.log(name, 'FAILED', String(e).slice(0, 500))
    await shot('failed').catch(() => {})
  }
  await context.close()
}
const button = (page, name) => page.getByRole('button', { name, exact: true }).click()
const just = (_, shot) => shot('1')
const wide = { viewport: { width: 1280, height: 800 } }
const dark = { colorScheme: 'dark' }
for (const v of ['A', 'B', 'C']) {
  run(`${v}-ready`, `/pancake?v=${v}&s=ready`, just)
  run(`${v}-none`, `/pancake?v=${v}&s=none`, just)
  run(`${v}-wide`, `/pancake?v=${v}&s=suggest`, just, { ...wide, ...dark })
}
run('A-stuck', '/pancake?v=A&s=stuck', just)
run('A-measured', '/pancake?v=A&s=measured', just)
run('A-archived', '/pancake?v=A&s=archived', just, dark)
run('C-measuring', '/pancake?v=C&s=ready', async (page, shot) => {
  await button(page, 'Measuring')
  await shot('1')
})
run('suggest', '/pancake?v=A&s=suggest', async (page, shot) => {
  await shot('1')
  await button(page, 'Change both')
  await page.getByText('Both stretches are changed.').waitFor()
  await page.getByText('Pancake straight arm lifts').first().waitFor()
  await button(page, 'Undo')
  await page.getByRole('button', { name: 'Change both' }).waitFor()
  await button(page, 'Keep mine')
  if (await page.getByRole('button', { name: 'Keep mine' }).count()) throw new Error('still there')
})
run('worse', '/pancake?v=A&s=worse', async (page) => {
  await page.getByText('Less deep than last time.').waitFor()
  if (await page.getByRole('button', { name: 'Keep mine' }).count()) throw new Error('too early')
})
run('add', '/pancake?v=A&s=resting', async (page, shot) => {
  await button(page, 'Measure')
  await shot('1-empty')
  await page.getByText('use a drawn photo').click()
  const photo = page.locator('.cursor-crosshair')
  await photo.scrollIntoViewIfNeeded()
  const box = await photo.boundingBox()
  for (const [x, y] of [
    [0.383, 0.729],
    [0.575, 0.626],
  ]) {
    await page.mouse.click(box.x + box.width * x, box.y + box.height * y)
    await page.waitForTimeout(100)
  }
  await page.getByText('Forehead', { exact: true }).click()
  await shot('2-filled')
  console.log('angle', await page.getByLabel('Angle in degrees').inputValue())
  await button(page, 'Save')
  await page.getByText('Saved').waitFor()
  await shot('3-saved')
  await button(page, 'Edit measurement')
  await page.waitForTimeout(600)
  await page.getByText('Forehead', { exact: true }).click()
  await page.getByLabel('Angle in degrees').fill('25')
  await button(page, 'Save')
  await page.getByText('25°').first().waitFor()
  await button(page, 'Delete only the photo')
  await page.getByText('The photo is deleted').waitFor()
  await shot('4-no-photo')
  await button(page, 'Undo')
  await button(page, 'Delete measurement')
  await page.getByText(/^The measurement of/).waitFor()
  await button(page, 'Undo')
  await page.getByText('25°').first().waitFor()
})
run('compare', '/pancake?v=A&s=ready', async (page, shot) => {
  await button(page, 'Compare')
  await shot('1-both')
  await button(page, 'Fade')
  await shot('2-fade')
  await button(page, 'Slide')
  await shot('3-slide')
  await page.getByLabel('Then', { exact: true }).selectOption({ index: 3 })
  await button(page, 'Fade')
  await shot('4-other')
})
const fill = async (page) => {
  await page.locator('[data-prototype-bar] button[aria-expanded]').click()
  await button(page, 'Put a front lever plan on Home')
  await page.getByText('Done: a front lever').waitFor()
  await page.locator('[data-prototype-bar] button[aria-expanded]').click()
}
for (const c of ['1', '2', '3'])
  run(`home-${c}`, `/?c=${c}&s=ready`, async (page, shot) => {
    await fill(page)
    await shot('1')
  })
run('home-wide', '/?c=1&s=back', async (page, shot) => (await fill(page), shot('1')), wide)
run('home-none', '/?c=3&s=measured', just)
run('progress', '/progress?s=ready', just)
run('small', '/pancake?v=B&s=ready', just, { viewport: { width: 360, height: 640 } })
const queue = jobs.filter(({ name }) => !only || name.startsWith(only))
await Promise.all(
  [1, 2, 3, 4, 5].map(async () => {
    while (queue.length) await go(queue.shift())
  }),
)
await browser.close()
