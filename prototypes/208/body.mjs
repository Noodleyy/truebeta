/* global process, console, localStorage */
// PROTOTYPE for ticket 208, throwaway. Large pictures of the steps of every stretch.
// node prototypes/208/body.mjs <base url> <folder> [palette] [mode] [names, by comma] [turned]
import { chromium } from '@playwright/test'
const [base, out, palette = 'sunset', mode = 'light', only, turned] = process.argv.slice(2)
const all = [
  "Tailor's pose",
  'Standing pike good morning',
  'Straddle Jefferson curl',
  'Pancake good morning',
  'Pancake straight arm lifts',
  'Standing pancake hang',
  'Pancake lifts',
]
const names = only ? all.filter((each) => only.split(',').some((part) => each.includes(part))) : all
const browser = await chromium.launch({ args: ['--mute-audio', '--enable-unsafe-swiftshader'] })
const problems = []
async function one(name) {
  const context = await browser.newContext({
    viewport: { width: 412, height: 900 },
    deviceScaleFactor: 2,
  })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  await page.addInitScript(
    (each) => Object.entries(each).forEach(([k, v]) => localStorage.setItem(k, v)),
    { palette, mode },
  )
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(String(e)))
  await page.goto(`${base}/pancake/stretches?motion=waits`)
  await page.getByRole('button', { name: `How to do ${name}` }).click()
  const sheet = page.locator('dialog[open]')
  await sheet.locator('canvas').waitFor()
  const file = `${out}/${palette}-${mode}-${name.replaceAll(/\W/g, '')}`
  const steps = await sheet.getByRole('button', { name: /^Show step|^The goal/ }).all()
  for (const [step, each] of steps.entries()) {
    await each.click()
    await page.waitForTimeout(1600)
    await sheet.locator('canvas').screenshot({ path: `${file}-${step + 1}.png` })
    if (turned && step < 3)
      for (let n = 1; n <= 2; n++) {
        for (let m = 0; m < 2; m++)
          await sheet.getByRole('button', { name: 'Turn the figure' }).click()
        await page.waitForTimeout(900)
        await sheet.locator('canvas').screenshot({ path: `${file}-${step + 1}-t${n}.png` })
      }
  }
}
for (let at = 0; at < names.length; at += 4)
  await Promise.all(
    names.slice(at, at + 4).map((n) => one(n).catch((e) => problems.push(String(e)))),
  )
await browser.close()
console.log(problems.length ? [...new Set(problems)].join('\n') : 'no problems')
