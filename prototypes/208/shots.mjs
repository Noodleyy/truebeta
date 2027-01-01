/* global process, console, localStorage */
// PROTOTYPE for ticket 208, throwaway. node prototypes/208/shots.mjs <base url> <folder> [palette] [mode]
import { chromium } from '@playwright/test'
const [base, out, palette = 'sunset', mode = 'light'] = process.argv.slice(2)
const browser = await chromium.launch({ args: ['--mute-audio', '--enable-unsafe-swiftshader'] })
const problems = []
const only = process.argv[6]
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
const shot = (page, name) => page.screenshot({ path: `${out}/${palette}-${mode}-${name}.png` })
const answers = [
  ['No', 'I can’t lean forward yet'],
  ['Yes', 'Forward, not to the floor'],
  ['No', 'My head touches the floor'],
  ['Yes', 'My chest or belly too'],
]
// Every stretch in each of its steps, opened from the flowchart.
for (const [at, [first, second]] of answers.entries())
  jobs.push(async () => {
    const page = await open('/pancake/plan?motion=waits')
    if (at === 0) {
      await page.waitForTimeout(900)
      await page.screenshot({ path: `${out}/${palette}-${mode}-flow-empty.png`, fullPage: true })
    }
    await page.locator('label', { hasText: new RegExp(`^${first}$`) }).click()
    await page.locator('label', { hasText: second }).click()
    if ((await page.getByRole('radio', { checked: true }).count()) !== 2)
      problems.push('an answer was not taken')
    await page.waitForTimeout(900)
    await page.screenshot({ path: `${out}/${palette}-${mode}-flow${at}.png`, fullPage: true })
    if (only === 'flow') return
    for (const button of await page.getByRole('button', { name: /^How to do/ }).all()) {
      const name = (await button.getAttribute('aria-label')).slice(10).replaceAll(/\W/g, '')
      await button.click()
      const sheet = page.locator('dialog[open]')
      await sheet.locator('canvas').waitFor()
      const steps = await sheet.getByRole('button', { name: /^Show step|^The goal/ }).all()
      for (const [step, each] of steps.entries()) {
        await each.click()
        await page.waitForTimeout(1500)
        await sheet
          .locator('canvas')
          .screenshot({ path: `${out}/${palette}-${mode}-D-${name}-${step + 1}.png` })
      }
      await sheet.getByRole('button', { name: 'Turn the figure' }).click()
      await page.waitForTimeout(900)
      await sheet
        .locator('canvas')
        .screenshot({ path: `${out}/${palette}-${mode}-D-${name}-turned.png` })
      await sheet.screenshot({ path: `${out}/${palette}-${mode}-D-${name}.png` })
      await page.keyboard.press('Escape')
      await sheet.waitFor({ state: 'detached' })
    }
  })
jobs.push(async () => {
  const page = await open('/pancake')
  await shot(page, 'page')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.getByRole('button', { name: 'Log set' }).waitFor()
  await page.waitForTimeout(600)
  await shot(page, 'log')
  const desktop = await open('/pancake/plan', { width: 1280, height: 900 })
  await desktop.locator('label', { hasText: /^No$/ }).click()
  await desktop.waitForTimeout(900)
  await shot(desktop, 'flow-desktop')
})
await Promise.all(jobs.map((job) => job().catch((e) => problems.push(String(e)))))
await browser.close()
console.log(problems.length ? [...new Set(problems)].join('\n') : 'no problems')
