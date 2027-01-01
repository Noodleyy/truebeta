import type { Page } from '@playwright/test'
import { expect, goOnWithoutInstalling, test } from './fixtures.ts'

const name = 'Front lever hypertrophy'
const card = (page: Page) => page.getByRole('link', { name: new RegExp(`^${name} 6 weeks`) })
const addButton = (page: Page) => page.getByRole('button', { name: 'Add plan' })
const added = (page: Page, plan: string) => page.getByText(`“${plan}” is added to your routines.`)

test('a plan is found on Home, filled in and added', async ({
  page,
  expectScreen,
  expectSheet,
}) => {
  await page.goto('/')
  await goOnWithoutInstalling(page)
  await expect(card(page)).toBeVisible()
  await expectScreen('Home')

  await card(page).click()
  await expectScreen(name)
  // In view without scrolling, on a screen too short for the text and the list.
  const { width, height } = page.viewportSize()!
  await page.setViewportSize({ width, height: 420 })
  await expect(addButton(page)).toBeInViewport({ ratio: 1 })
  await page.setViewportSize({ width, height })
  const text = (await page.getByText('Your level:').boundingBox())!
  const list = (await page.getByRole('list', { name: 'Your exercises' }).boundingBox())!
  // Beside the list from 1024 px, above it below that.
  expect(width >= 1024 ? text.x + text.width <= list.x : text.y < list.y).toBe(true)

  // By keyboard: a row, a step, and back to the row.
  const row = page.getByRole('button', { name: /^Unsupported static/ })
  await row.focus()
  await page.keyboard.press('Enter')
  await expectSheet('Unsupported static')
  const sheet = page.getByRole('dialog', { name: 'Unsupported static' })
  await sheet.getByRole('radio', { name: 'Tuck', exact: true }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(sheet.getByRole('radio', { name: 'Advanced tuck' })).toBeChecked()
  await page.keyboard.press('Escape')
  await expect(row).toBeFocused()
  await expect(row).toHaveText('Unsupported static Front lever hold · Advanced tuck')

  await addButton(page).click()
  await expect(added(page, name)).toBeVisible()
  await expect(card(page)).toBeHidden()
  await expectScreen('Home')

  await page.goto('/plans/built-in/front-lever-hypertrophy')
  await expect(page.getByRole('link', { name: 'Go to your plan' })).toBeVisible()
  await expectScreen(name)
  await page.getByRole('link', { name: 'Go to your plan' }).click()
  await expect(page.getByRole('list', { name: 'Weeks of the plan' })).toBeVisible()
})

test('a plan that the athlete has without a running Cycle', async ({ page, expectScreen }) => {
  await page.goto('/plans/built-in/front-lever-hypertrophy')
  await goOnWithoutInstalling(page)
  await addButton(page).click()
  await expect(added(page, name)).toBeVisible()
  // No screen stops a Cycle yet.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('truebeta')
        open.onsuccess = () => {
          const transaction = open.result.transaction('cycles', 'readwrite')
          const store = transaction.objectStore('cycles')
          const all = store.getAll()
          all.onsuccess = () => {
            for (const cycle of all.result as object[]) store.put({ ...cycle, ended: 'stopped' })
          }
          transaction.oncomplete = () => resolve()
        }
      }),
  )

  await page.goto('/plans/built-in/front-lever-hypertrophy')
  await expect(page.getByRole('button', { name: 'Start a new cycle' })).toBeVisible()
  await expectScreen(name)

  await page.getByRole('button', { name: 'Add it a second time' }).click()
  await expect(page.getByRole('button', { name: /^Unsupported static/ })).toBeFocused()
  await addButton(page).click()
  await expect(added(page, `${name} (2)`)).toBeVisible()
})
