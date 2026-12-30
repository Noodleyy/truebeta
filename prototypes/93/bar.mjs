/* eslint-disable */
import { chromium, firefox } from '@playwright/test'
const out = process.argv[2]
await Promise.all(
  [
    ['chromium', chromium],
    ['firefox', firefox],
  ].map(async ([n, t]) => {
    let b
    try {
      b = await t.launch()
    } catch (e) {
      return console.log(n, e.message.split('\n')[0])
    }
    await Promise.all(
      [
        ['light', 412],
        ['dark', 412],
        ['light', 1280],
      ].map(async ([scheme, width]) => {
        const p = await (
          await b.newContext({ viewport: { width, height: 800 }, colorScheme: scheme })
        ).newPage()
        p.on('pageerror', (e) => console.log(n, scheme, width, 'ERR', e.message))
        p.on('console', (m) => m.type() === 'error' && console.log(n, scheme, width, m.text()))
        await p.goto('https://preview1.truebeta.noodleyy.dev/?receive=a')
        await p.waitForTimeout(2500)
        const bar = p.locator('[data-prototype-bar]')
        console.log(
          n,
          scheme,
          width,
          await bar.count(),
          JSON.stringify(await bar.innerText().catch(() => '')),
        )
        await p.screenshot({ path: `${out}/bar-${n}-${scheme}-${width}.png` })
        const label = bar.locator('button[aria-expanded]')
        await label.click({ timeout: 5000 })
        await p.waitForTimeout(300)
        await p.screenshot({ path: `${out}/bar-${n}-${scheme}-${width}-open.png` })
      }),
    )
    await b.close()
  }),
)
