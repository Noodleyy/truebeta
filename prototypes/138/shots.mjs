/* eslint-disable */
// Every situation in every variant, on a phone and on desktop. Usage: node shots.mjs <out> <base> [filter]
import { chromium } from '@playwright/test'
const [out, base, filter = ''] = process.argv.slice(2)
const browser = await chromium.launch({ args: ['--mute-audio'] })
const m = { width: 412, height: 860 }
const s = { width: 390, height: 640 }
const d = { width: 1280, height: 850 }
const errors = []
const jobs = []
const shot = (name, go, v, act, sizes = { m, d }) => {
  for (const [k, size] of Object.entries(sizes)) {
    const full = `${k}-${name}`
    if (full.includes(filter)) jobs.push([full, size, go, v, act])
  }
}
const btn = (n) => (p) => p.getByRole('button', { name: n }).first().click()
const lnk = (n) => (p) => p.getByRole('link', { name: n }).first().click()
const take = btn(/^(Go to|Go back to|Add \d|Take the|Advanced tuck from)/)
for (const v of 'ABC') {
  for (const go of ['step', 'weight', 'first', 'open', 'easier', 'lighter'])
    shot(`log-${go}-${v}`, go, `log=${v}`, undefined, go === 'step' ? { m, s, d } : { m })
  shot(`log-resting-${v}`, 'resting', `log=${v}`, undefined, { m, s, d })
  shot(`log-taken-${v}`, 'step', `log=${v}`, take)
  shot(`log-taken-resting-${v}`, 'resting', `log=${v}`, take, { s })
  shot(`set-${v}`, 'editor', `set=${v}`, btn(/^Pull-up/))
}
shot('log-deload', 'deload', '')
shot('else-A', 'finished', 'else=A')
shot('else-B-home', 'home', 'else=B')
shot('else-B-plan', 'plan', 'else=B')
shot('else-B-list', 'day', 'else=B', btn('All exercises'), { m })
shot('else-B-aside', 'day', 'else=B', undefined, { d })
shot('else-C', 'progress', 'else=C')
shot('else-C-one', 'progress', 'else=C', lnk(/^Pull-up/), { m })
shot('settings', 'settings', '')
let i = 0
await Promise.all(
  Array.from({ length: 8 }, async () => {
    while (i < jobs.length) {
      const [name, size, go, v, act] = jobs[i++]
      const ctx = await browser.newContext({
        viewport: size,
        reducedMotion: 'reduce',
        serviceWorkers: 'block',
        colorScheme: name.includes('B') ? 'dark' : 'light',
      })
      const page = await ctx.newPage()
      page.setDefaultTimeout(8000)
      page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
      page.on('console', (x) => x.type() === 'error' && errors.push(`${name}: ${x.text()}`))
      try {
        await page.goto(`${base}/?${v}&go=${go}`)
        // Opened from `?go=`, the address loses it once the situation is there.
        await page.waitForURL((url) => !url.search.includes('go='))
        await page.waitForTimeout(500)
        if (act) await act(page)
        await page.waitForTimeout(300)
        const over = await page.evaluate(() => [
          document.documentElement.scrollWidth - innerWidth,
          // Without the bar of the prototype itself.
          document.documentElement.scrollHeight -
            innerHeight -
            document.querySelector('[data-prototype-bar]').offsetHeight,
        ])
        if (over[0] > 0) errors.push(`${name}: overflows by ${over[0]}px`)
        if (name.includes('log-') && over[1] > 0) errors.push(`${name}: scrolls ${over[1]}px`)
        await page.screenshot({ path: `${out}/${name}.png`, fullPage: !name.includes('log-') })
      } catch (e) {
        errors.push(`${name}: ${e.message.split('\n').slice(0, 2).join(' ')}`)
        await page.screenshot({ path: `${out}/${name}.png` })
      }
      await ctx.close()
    }
  }),
)
await browser.close()
console.log(errors.join('\n') || 'no errors', jobs.length)
