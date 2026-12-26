import { expect, expectNoAxeViolations, test } from './fixtures.ts'

test('an axe scan waits for the movement that ends, and gives the motion setting back', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/settings')
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  // Halfway, both texts have too little contrast: the first while it fades in, the second while its
  // colours change with the colour scheme or the Palette.
  await page.evaluate(() => {
    const add = (text: string) => {
      const element = document.createElement('p')
      element.className = 'bg-surface text-text'
      element.textContent = text
      document.querySelector('main')!.append(element)
      return element
    }
    add('Fades in').animate({ opacity: [0, 1] }, 2000)
    add('Changes colour').style.transition = 'color 1s, background-color 1s'
    add('Never ends').animate(
      { translate: ['0', '1rem'] },
      { duration: 1000, iterations: Infinity },
    )
  })

  await expectNoAxeViolations(page)

  expect(
    await page.evaluate(() => matchMedia('(prefers-reduced-motion: no-preference)').matches),
  ).toBe(true)
})
