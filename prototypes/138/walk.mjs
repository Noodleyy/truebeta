/* eslint-disable */
// Does what an athlete does with the hint. Usage: node walk.mjs <base>
import { chromium } from '@playwright/test'
const base = process.argv[2]
const b = await chromium.launch({ args: ['--mute-audio'] })
const open = async (query, size = { width: 412, height: 860 }) => {
  const ctx = await b.newContext({ viewport: size, serviceWorkers: 'block' })
  const p = await ctx.newPage()
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => console.log(query, 'ERR', e.message))
  p.on('console', (m) => m.type() === 'error' && console.log(query, m.text()))
  await p.goto(`${base}/?${query}`)
  await p.waitForURL((u) => !u.search.includes('go='))
  return p
}
const is = async (what, got, want) => {
  if (got !== want) throw new Error(`${what}: ${got}, not ${want}`)
}
const btn = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' }).first()
const number = async (p, want) => {
  await p.waitForFunction(
    (w) => document.querySelector('[data-log=value] input')?.value === w,
    want,
  )
}
const texts = {
  step: ['Go to Advanced tuck', '12', '8', 'Back to Tuck'],
  weight: ['Go to 12.5 kg', '8', '5', 'Back to 10 kg'],
  first: ['Add 2.5 kg', '12', '8', 'Back to no added weight'],
  easier: ['Go back to One leg', '2', '3', 'Back to Straddle'],
  lighter: ['Go to 17.5 kg', '6', '6', 'Back to 20 kg'],
}
const jobs = {}
for (const v of 'AB')
  for (const [go, [take, before, after, back]] of Object.entries(texts))
    jobs[`${v} ${go}: take, undo, take, log, gone`] = async () => {
      const p = await open(`log=${v}&go=${go}`)
      await number(p, before)
      await btn(p, take).click()
      await number(p, after)
      await btn(p, back).click()
      await number(p, before)
      await btn(p, take).click()
      await number(p, after)
      await p.waitForTimeout(500)
      await is(
        'focus',
        await p.evaluate(() => document.activeElement.getAttribute('aria-label')),
        'Log set',
      )
      await btn(p, 'Log set').click()
      await btn(p, /^Set 1, \d+/).waitFor()
      await p.waitForTimeout(500)
      await is('undo is gone', await btn(p, back).count(), 0)
      await is('hint is gone', await btn(p, take).count(), 0)
    }
jobs['C: stay, then the number'] = async () => {
  const p = await open('log=C&go=step')
  await btn(p, /stay on this/).click()
  await number(p, '12')
}
jobs['C: up'] = async () => {
  const p = await open('log=C&go=step')
  await btn(p, /^Advanced tuck/).click()
  await number(p, '8')
}
jobs['A: not now, and no hint after a set'] = async () => {
  const p = await open('log=A&go=step')
  await btn(p, 'Not now').click()
  await btn(p, /^Go to/).waitFor({ state: 'detached' })
  const q = await open('log=A&go=weight')
  await number(q, '8')
  await btn(q, 'Log set').click()
  await btn(q, /^Go to/).waitFor({ state: 'detached' })
}
jobs['off for one, and off for all'] = async () => {
  const p = await open('set=A&go=editor')
  await btn(p, /^Pull-up/).click()
  await p.locator('label', { hasText: /^Off$/ }).click()
  await btn(p, 'Done').click()
  await p.goto(`${base}/progress?else=C`)
  await p.getByText('Advanced tuck').waitFor()
  await is('pull-up', await p.getByText('12.5 kg').count(), 0)
  await p.goto(`${base}/settings`)
  await p.getByRole('switch', { name: 'Progress hints' }).uncheck()
  await p.goto(`${base}/progress`)
  await p.getByText('Dip').waitFor()
  await is('all', await p.getByText('Advanced tuck').count(), 0)
}
jobs['deload: none'] = async () => {
  const p = await open('go=deload')
  await p.getByText('Deload week: go lighter too').waitFor()
  await is('hint', await p.getByRole('region', { name: 'Progress hint' }).count(), 0)
}
await Promise.all(
  Object.entries(jobs).map(async ([name, job]) => {
    try {
      await job()
      console.log('ok  ', name)
    } catch (e) {
      console.log('FAIL', name, e.message.split('\n').slice(0, 3).join(' '))
    }
  }),
)
await b.close()
