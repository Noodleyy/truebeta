import { expect, test } from './fixtures.ts'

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
  expect(chartLibrary).toEqual([])
  await page.getByRole('link', { name: /Pull-up/ }).click()
  await expect(dots).toHaveCount(1)
  expect(chartLibrary).not.toEqual([])
  const [frame, dot] = [(await chart.boundingBox())!, (await dots.boundingBox())!]
  expect(dot.x).toBeGreaterThan(frame.x + frame.width / 4)
  expect(dot.x).toBeLessThan(frame.x + (frame.width * 3) / 4)
  expect(dot.y).toBeGreaterThan(frame.y + frame.height / 8)
  expect(dot.y).toBeLessThan(frame.y + (frame.height * 7) / 8)
  await expectScreen('Pull-up')

  await logOne('9')
  await page.getByRole('link', { name: 'Progress' }).click()
  await page.getByRole('link', { name: /Pull-up/ }).click()
  await expect(dots).toHaveCount(2)
  await expect(page.getByText('9 reps')).toBeVisible()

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
  await expectScreen('Pull-up')

  await page.getByRole('button', { name: 'Show table' }).click()
  await expect(page.getByRole('row')).toHaveCount(3)
  await expectScreen('Pull-up')

  // Without the chart library the screen still works.
  await page.route('**/ProgressChart*', (route) => route.abort())
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('could not be loaded')
  await page.getByRole('button', { name: 'Show table' }).click()
  await expect(page.getByRole('row')).toHaveCount(3)
})
