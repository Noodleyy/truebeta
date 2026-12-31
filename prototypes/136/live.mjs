/* eslint-disable */
// The deployed site: every situation, and one walk from adding a plan to a logged Set. Usage: node live.mjs <base>
import { chromium } from '@playwright/test'
const base = process.argv[2]
const b = await chromium.launch({ args: ['--mute-audio'] })
const want = {
  new: 'Your first routine',
  own: 'Push and core',
  week2: 'Week 2 of 6',
  rest: 'Up next, rest first',
  after: 'Go on with Hypertrophy 2',
  deload: 'Week 6 of 6 · Deload',
  away: 'Welcome back',
  finish: 'Start another cycle',
  second: 'Add Front lever skill',
  progress: 'Are you getting better?',
  none: 'Start cycle',
  two: 'Week 1 of 5',
}
const open = async (path) => {
  const p = await (
    await b.newContext({
      viewport: { width: 412, height: 860 },
      colorScheme: 'dark',
      serviceWorkers: 'block',
    })
  ).newPage()
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => console.log(path, 'ERR', e.message))
  p.on('console', (m) => m.type() === 'error' && console.log(path, m.text()))
  await p.goto(base + path)
  return p
}
const checks = Object.entries(want).map(async ([go, text]) => {
  const p = await open(`/?go=${go}`)
  await p.getByText(text).first().waitFor()
  console.log(go, 'ok')
})
checks.push(
  (async () => {
    const p = await open('/?go=own&choose=C')
    const btn = (name) => p.getByRole('button', { name, exact: typeof name === 'string' }).first()
    await p.getByRole('link', { name: /^Front lever hypertrophy/ }).click()
    await btn(/^Front lever hold/).click()
    await p.getByText('Advanced tuck', { exact: true }).click()
    await btn('Add plan').click()
    await p.getByText('Week 1 of 6').waitFor()
    for (const [r, sets] of [
      ['Skill 1', 6],
      ['Hypertrophy 1', 4],
      ['Skill 2', 6],
      ['Hypertrophy 2', 4],
    ]) {
      await btn(`Start ${r}`).click()
      if (r === 'Skill 1')
        await p
          .getByText(/Advanced tuck/)
          .first()
          .waitFor()
      for (let i = 0; i < sets; i++) {
        await btn('Log set').click()
        await p.waitForTimeout(700)
      }
      await p.getByRole('link', { name: 'Done' }).click()
      await p.getByRole('heading', { name: 'Home' }).waitFor()
    }
    await p.getByText('Week 2 of 6').waitFor()
    console.log('walk: week 1 done, now in week 2: ok')
  })(),
)
for (const r of await Promise.allSettled(checks))
  if (r.status === 'rejected')
    console.log('FAIL', r.reason.message.split('\n').slice(0, 4).join(' '))
await b.close()
