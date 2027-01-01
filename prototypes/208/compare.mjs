/* global process, console, localStorage, document, getComputedStyle */
// PROTOTYPE for ticket 208, throwaway. Every figure in every stretch, from the page that compares
// them. node prototypes/208/compare.mjs <base url> <folder> [palette] [mode] [stretch ids, by comma]
import { chromium } from '@playwright/test'
const [base, out, palette = 'sunset', mode = 'light', only] = process.argv.slice(2)
const all = ['tailor', 'pike', 'jefferson', 'good-morning', 'straight-arm', 'hang', 'lifts']
const browser = await chromium.launch({ args: ['--mute-audio', '--enable-unsafe-swiftshader'] })
const problems = []
async function one(ids) {
  const context = await browser.newContext({ viewport: { width: 412, height: 1700 } })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  await page.addInitScript(
    (each) => Object.entries(each).forEach(([k, v]) => localStorage.setItem(k, v)),
    { palette, mode },
  )
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(String(e)))
  await page.goto(`${base}/pancake/figures`)
  await page.locator('canvas').nth(4).waitFor()
  for (const id of ids) {
    await page.locator('select').selectOption(id)
    const steps = page.getByRole('button', { name: /^\d$/ })
    for (const at of [0, 1, 2].slice(0, await steps.count())) {
      await steps.nth(at).click()
      await page.waitForTimeout(2000)
      // Nothing of the page may lie over a figure in its picture.
      await page.evaluate(() => {
        for (const each of document.querySelectorAll('body *'))
          if (['fixed', 'sticky'].includes(getComputedStyle(each).position))
            each.style.visibility = 'hidden'
      })
      for (let n = 0; n < 5; n++)
        await page
          .locator('canvas')
          .nth(n)
          .screenshot({ path: `${out}/${palette}-${mode}-${id}-${at + 1}-f${n + 1}.png` })
      await page.evaluate(() => {
        for (const each of document.querySelectorAll('[style*="visibility"]'))
          each.style.visibility = ''
      })
    }
    if (id === ids[0])
      await page.screenshot({ path: `${out}/${palette}-${mode}-compare-${id}.png` })
  }
}
const ids = only ? only.split(',') : all
const groups = [0, 1, 2].map((n) => ids.filter((_, at) => at % 3 === n)).filter((g) => g.length)
await Promise.all(groups.map((g) => one(g).catch((e) => problems.push(String(e)))))
await browser.close()
console.log(problems.length ? [...new Set(problems)].join('\n') : 'no problems')
