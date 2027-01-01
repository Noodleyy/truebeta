/* global process, console, localStorage */
// PROTOTYPE for ticket 208, throwaway. node prototypes/208/shots.mjs <base url> <folder> [palette] [mode]
import { chromium } from '@playwright/test'
const [base, out, palette = 'sunset', mode = 'light'] = process.argv.slice(2)
const browser = await chromium.launch({ args: ['--mute-audio', '--enable-unsafe-swiftshader'] })
const problems = []
const names = ["Tailor's pose", 'Pancake good morning', 'Standing pancake hang']
async function open(path, size = { width: 412, height: 860 }) {
  const context = await browser.newContext({ viewport: size, hasTouch: size.width < 600 })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  await page.addInitScript(
    (each) => Object.entries(each).forEach(([k, v]) => localStorage.setItem(k, v)),
    { palette, mode },
  )
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(String(e)))
  await page.goto(base + path)
  return page
}
const jobs = []
for (const variant of ['A', 'B', 'C'])
  for (const [at, name] of names.entries())
    jobs.push(async () => {
      const page = await open(`/pancake?variant=${variant}&motion=waits`)
      await page.getByRole('button', { name: `How to: ${name}` }).click()
      await page.waitForTimeout(1500)
      const sheet = page.locator('dialog[open]')
      await sheet.screenshot({ path: `${out}/${palette}-${mode}-${variant}${at}.png` })
      if (variant === 'C') return
      for (const step of [1, 2]) {
        await page.getByRole('button', { name: `Show step ${step}` }).click()
        await page.waitForTimeout(300)
        await sheet
          .locator('.touch-pan-y')
          .screenshot({ path: `${out}/${palette}-${mode}-${variant}${at}-step${step}.png` })
      }
      await page.getByRole('button', { name: 'Turn the figure' }).click()
      await page.waitForTimeout(300)
      await sheet
        .locator('.touch-pan-y')
        .screenshot({ path: `${out}/${palette}-${mode}-${variant}${at}-turned.png` })
    })
for (const button of ['words', 'icon', 'picture'])
  jobs.push(async () => {
    const page = await open(`/pancake?button=${button}`)
    await page.screenshot({ path: `${out}/${palette}-${mode}-page-${button}.png` })
    await page.goto(`${base}/pancake/plan?button=${button}`)
    await page.screenshot({ path: `${out}/${palette}-${mode}-plan-${button}.png` })
    await page.goto(`${base}/pancake?button=${button}`)
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    await page.getByRole('button', { name: 'Log set' }).waitFor()
    await page.waitForTimeout(600)
    await page.screenshot({ path: `${out}/${palette}-${mode}-log-${button}.png` })
    await page.getByRole('button', { name: 'All exercises' }).first().click()
    await page
      .getByRole('button', { name: /^Standing pancake hang/ })
      .first()
      .click()
    await page.waitForTimeout(900)
    await page.screenshot({ path: `${out}/${palette}-${mode}-loglong-${button}.png` })
  })
jobs.push(async () => {
  const page = await open('/pancake?variant=B&motion=waits', { width: 1280, height: 720 })
  await page.getByRole('button', { name: 'How to: Pancake good morning' }).click()
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${out}/${palette}-${mode}-desktop.png` })
})
await Promise.all(jobs.map((job) => job().catch((e) => problems.push(String(e)))))
await browser.close()
console.log(problems.length ? [...new Set(problems)].join('\n') : 'no problems')
