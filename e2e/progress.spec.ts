import { expect, test } from './fixtures.ts'
import { besideListLevel, isDesktop } from './layout.ts'

// The service worker would serve the chart from its cache, past the route that blocks it below.
test.use({ serviceWorkers: 'block' })

test('an Exercise is followed in Progress, as a chart and as a table', async ({
  page,
  expectScreen,
  expectSheet,
}) => {
  // Many axe scans, each in light and dark.
  test.slow()
  const chartLibrary: string[] = []
  page.on('request', (request) => {
    if (/ProgressChart/.test(request.url())) chartLibrary.push(request.url())
  })

  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await expectSheet('Add exercise')
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
  await page.getByRole('button', { name: 'Create exercise' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expectScreen('New routine')
  await page.getByRole('button', { name: 'Save routine' }).click()
  await expectScreen('Home')

  const logOne = async (value: string) => {
    await page.getByRole('link', { name: 'Home' }).click()
    await page.getByRole('button', { name: 'Start Pull day' }).click()
    await page.getByRole('textbox', { name: 'Reps' }).fill(value)
    await page.getByRole('button', { name: 'Log set' }).click()
    await expect(page.getByRole('button', { name: `Set 1, ${value} reps` })).toBeVisible()
  }
  const chart = page.getByRole('figure', { name: 'Pull-up, best Set per Session' })
  const dots = chart.locator('.recharts-line-dot')

  // One single Session: a dot well inside the chart, not on its edge.
  await logOne('7')
  await expectScreen('Pull-up')
  await page.getByRole('link', { name: 'Progress' }).click()
  await expect(page.getByRole('link', { name: /Pull-up/ })).toContainText('7 reps')
  await expectScreen('Progress')
  // On desktop the list comes with the first chart beside it.
  if (!isDesktop(page)) expect(chartLibrary).toEqual([])
  await page.getByRole('link', { name: /Pull-up/ }).click()
  await expect(dots).toHaveCount(1)
  expect(chartLibrary).not.toEqual([])
  // A single day is named once.
  await expect(chart.getByText(/^\d{1,2} \w{3,4} \d{4}$/)).toHaveCount(1)
  const [frame, dot] = [(await chart.boundingBox())!, (await dots.boundingBox())!]
  expect(dot.x).toBeGreaterThan(frame.x + frame.width / 4)
  expect(dot.x).toBeLessThan(frame.x + (frame.width * 3) / 4)
  expect(dot.y).toBeGreaterThan(frame.y + frame.height / 8)
  expect(dot.y).toBeLessThan(frame.y + (frame.height * 7) / 8)
  await expectScreen('Pull-up', besideListLevel(page))

  await logOne('9')
  await page.getByRole('link', { name: 'Progress' }).click()
  await page.getByRole('link', { name: /Pull-up/ }).click()
  await expect(dots).toHaveCount(2)
  await expect(page.getByRole('paragraph').filter({ hasText: 'Best' })).toContainText('9 reps')

  // The line takes the accent of the colour scheme.
  const line = chart.locator('.recharts-line-curve')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(line).toHaveCSS('stroke', 'rgb(74, 35, 130)')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(line).toHaveCSS('stroke', 'rgb(255, 177, 153)')

  // The arrow keys walk through the Sessions.
  await chart.getByRole('application').focus()
  await page.keyboard.press('ArrowRight')
  await expect(chart.getByText('9 reps')).toBeVisible()
  await expectScreen('Pull-up', besideListLevel(page))

  await page.getByRole('button', { name: 'Show table' }).click()
  await expect(page.getByRole('row')).toHaveCount(3)
  await expectScreen('Pull-up', besideListLevel(page))

  // Without the chart library the screen still works.
  await page.route('**/ProgressChart*', (route) => route.abort())
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('could not be loaded')
  await page.getByRole('button', { name: 'Show table' }).click()
  await expect(page.getByRole('row')).toHaveCount(3)
})

test('Added weight and Progression steps are told apart in Progress', async ({
  page,
  expectScreen,
}) => {
  // Many axe scans, each in light and dark.
  test.slow()
  // Weeks apart, as training is: the chart is drawn over time.
  await page.clock.setFixedTime(new Date(2026, 2, 1, 10))

  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill('Levers')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Front lever')
  await page.getByRole('radio', { name: 'Seconds' }).check()
  await page.getByRole('button', { name: 'Create exercise' }).click()
  await page.getByRole('button', { name: /^Front lever/ }).click()
  await page.getByRole('button', { name: 'Progression steps' }).click()
  for (const name of ['Tuck', 'Advanced straddle']) {
    await page.getByRole('textbox', { name: 'New step' }).fill(name)
    await page.getByRole('button', { name: 'Add step' }).click()
    await expect(page.getByRole('row', { name })).toBeVisible()
  }
  await page
    .getByRole('dialog', { name: 'Progression steps' })
    .getByRole('button', { name: 'Close' })
    .click()
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Save routine' }).click()

  let day = 1
  const logOne = async (value: string, step: string) => {
    day += 7
    await page.clock.setFixedTime(new Date(2026, 2, day, 10))
    await page.getByRole('link', { name: 'Home' }).click()
    await page.getByRole('button', { name: 'Start Levers' }).click()
    await page.getByRole('button', { name: /^Progression step,/ }).click()
    await page.getByRole('button', { name: step, exact: true }).click()
    // The button can show the step already, while the sheet is still in the way.
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('textbox', { name: 'Seconds' }).fill(value)
    await page.getByRole('button', { name: 'Log set' }).click()
    await expect(page.getByRole('button', { name: `Set 1, ${value} seconds` })).toBeVisible()
  }
  await logOne('20', 'Tuck')
  await logOne('25', 'Tuck')
  await logOne('28', 'Tuck')
  await logOne('8', 'Advanced straddle')
  await page.getByRole('button', { name: 'Added weight, none' }).click()
  await page.getByRole('textbox', { name: 'Added weight' }).fill('2.5')
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('button', { name: 'Added weight, 2.5 kg' })).toBeVisible()
  await logOne('11', 'Advanced straddle')
  await logOne('30', 'Tuck')
  await logOne('12', 'Advanced straddle')

  await page.getByRole('link', { name: 'Progress' }).click()
  await expectScreen('Progress')
  // The small trend line breaks too.
  await expect(page.getByRole('list', { name: 'Exercises' }).locator('polyline')).toHaveCount(4)
  await page.getByRole('link', { name: /Front lever/ }).click()
  await expect(page.getByText('Best on Advanced straddle')).toBeVisible()
  for (const name of ['best Set', 'Added weight']) {
    const chart = page.getByRole('figure', { name: `Front lever, ${name} per Session` })
    await expect(chart.locator('.recharts-line-curve')).toHaveCount(4)
    const names = chart.getByText(/^(Tuck|Advanced straddle)$/)
    await expect(names).toHaveCount(4)
    // No name covers another.
    const boxes = await Promise.all((await names.all()).map((each) => each.boundingBox()))
    for (const [index, one] of boxes.entries()) {
      for (const other of boxes.slice(index + 1)) {
        const apart =
          one!.x + one!.width <= other!.x ||
          other!.x + other!.width <= one!.x ||
          one!.y + one!.height <= other!.y ||
          other!.y + other!.height <= one!.y
        expect(apart).toBe(true)
      }
    }
  }
  await expectScreen('Front lever', besideListLevel(page))

  // The time axis names both ends of the period, also on the narrowest phone. Reloaded, so that
  // the charts are drawn at that width from the start.
  await page.setViewportSize({ width: 320, height: 640 })
  await page.reload()
  for (const name of ['best Set', 'Added weight']) {
    const chart = page.getByRole('figure', { name: `Front lever, ${name} per Session` })
    await expect(chart.getByText('8 Mar 2026', { exact: true })).toBeVisible()
    await expect(chart.getByText('19 Apr 2026', { exact: true })).toBeVisible()
  }

  await page.getByRole('button', { name: 'Show table' }).click()
  await expect(page.getByRole('row')).toHaveCount(8)
  await expectScreen('Front lever', besideListLevel(page))
})
