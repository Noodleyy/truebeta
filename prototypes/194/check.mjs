/* global process, console, document, Buffer, scrollTo, getComputedStyle, localStorage */
// PROTOTYPE for ticket 194, throwaway. Aims at the dots of the drawings and compares the angle.
// node prototypes/194/check.mjs <base url> <folder for pictures>
import { chromium } from '@playwright/test'
const [base, out, only, palette = 'sunset', mode = 'light'] = process.argv.slice(2)
const drawings = [
  ['Half way, facing right', 37, 1, 0],
  ['Leaning back, facing left', 101, -1, 0],
  ['Just below flat, facing right', -4, 1, 0],
  ['Phone held at a slant, facing left', 58, -1, 4],
  ['Dark room, facing right', 30, 1, 0],
  ['White room, white shirt, facing left', 45, -1, 0],
  ['Yellow shirt, pink mat, facing right', 20, 1, 0],
]
const dots = (angle, facing, slant) => {
  const a = (angle * Math.PI) / 180
  const hip = [1500 - facing * 350, 1640]
  const sh = [hip[0] + facing * Math.cos(a) * 620, hip[1] - Math.sin(a) * 620]
  const f = (slant * Math.PI) / 180
  const turn = ([x, y]) => [
    (1500 + (x - 1500) * Math.cos(f) - (y - 1125) * Math.sin(f)) / 3000,
    (1125 + (x - 1500) * Math.sin(f) + (y - 1125) * Math.cos(f)) / 2250,
  ]
  return {
    hip: turn(hip),
    shoulder: turn(sh),
    floorLeft: turn([300, 1800]),
    floorRight: turn([2700, 1800]),
  }
}
const browser = await chromium.launch({ args: ['--mute-audio'] })
const problems = []
async function open(variant, floor, size) {
  const context = await browser.newContext({
    viewport: size,
    hasTouch: size.width < 600,
    isMobile: size.width < 600,
    deviceScaleFactor: 2,
  })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  await page.addInitScript(
    (each) => {
      for (const [k, v] of Object.entries(each)) localStorage.setItem(k, v)
    },
    { palette, mode },
  )
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(String(e)))
  await page.goto(`${base}/pancake/measure?variant=${variant}&floor=${floor}`)
  return page
}
async function measure(page, variant, floor, [name, angle, facing, slant], shot) {
  await page.getByRole('button', { name }).click()
  const d = dots(angle, facing, slant)
  const order =
    floor === 'line' ? ['floorLeft', 'floorRight', 'hip', 'shoulder'] : ['hip', 'shoulder']
  const stage = page.locator('.touch-none').first()
  await stage.waitFor()
  await page.waitForTimeout(150)
  // Looked up before each press, as the page may scroll. The photo fits inside the box, in the middle.
  let box, w, h
  const look = async () => {
    await page.evaluate(() => scrollTo(0, 0))
    await page.waitForTimeout(50)
    box = await stage.boundingBox()
    w = Math.min(box.width, box.height / 0.75)
    h = w * 0.75
  }
  const at = ([x, y]) => [box.x + (box.width - w) / 2 + x * w, box.y + (box.height - h) / 2 + y * h]
  const words = {
    hip: 'Hip',
    shoulder: 'Shoulder',
    floorLeft: 'Floor left',
    floorRight: 'Floor right',
  }
  for (const key of order) {
    await look()
    const [x, y] = at(d[key])
    if (variant === 'A') {
      await page.mouse.move(x - 20, y - 10)
      await page.mouse.down()
      await page.mouse.move(x, y, { steps: 3 })
      if (shot && key === 'shoulder') await page.screenshot({ path: `${out}/${shot}-placing.png` })
      await page.mouse.up()
    } else if (variant === 'D') {
      // Moves the whole line first, then drags the shoulder by its grip, in line with the hip.
      const grips = (name) => stage.getByRole('button', { name: new RegExp(`^${words[name]},`) })
      const middle = async (name) => {
        const b = await grips(name).boundingBox()
        return [b.x + 24, b.y + 24]
      }
      const pairOf = { hip: 'shoulder', floorLeft: 'floorRight' }[key]
      if (pairOf) {
        const spots =
          key === 'hip'
            ? [
                [0.38, 0.6],
                [0.56, 0.4],
              ]
            : [
                [0.25, 0.85],
                [0.75, 0.85],
              ]
        const [from, to] = spots.map(at)
        const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
        await page.mouse.move(...mid)
        await page.mouse.down()
        await page.mouse.move(mid[0] + x - from[0], mid[1] + y - from[1], { steps: 8 })
        await page.mouse.up()
      } else {
        const other = at(d[key === 'shoulder' ? 'hip' : 'floorLeft'])
        for (let n = 0; n < 2; n++) {
          const from = await middle(key)
          const label = await grips(key).getAttribute('aria-label')
          const [, px, py] = label.match(/(-?\d+)% from the left and (-?\d+)%/)
          const now = at([px / 100, py / 100])
          const out = Math.hypot(from[0] - now[0], from[1] - now[1])
          const length = Math.hypot(x - other[0], y - other[1])
          await page.mouse.move(...from)
          await page.mouse.down()
          const grip = [x + ((x - other[0]) / length) * out, y + ((y - other[1]) / length) * out]
          await page.mouse.move(...grip, { steps: 6 })
          await page.mouse.up()
        }
      }
    } else if (variant === 'B') {
      const grip = await stage
        .getByRole('button', { name: new RegExp(`^${words[key]},`) })
        .boundingBox()
      const label = await stage
        .getByRole('button', { name: new RegExp(`^${words[key]},`) })
        .getAttribute('aria-label')
      const [, px, py] = label.match(/(\d+)% from the left and (\d+)%/)
      const now = at([px / 100, py / 100])
      const gx = grip.x + 24,
        gy = grip.y + 24
      await page.mouse.move(gx, gy)
      await page.mouse.down()
      await page.mouse.move(gx + x - now[0], gy + y - now[1], { steps: 4 })
      await page.mouse.up()
      // The label is in whole percents: correct by tapping the photo itself.
      await page
        .getByRole('group', { name: 'Point' })
        .getByRole('button', { name: words[key] })
        .click()
      await page.mouse.click(x, y)
    } else {
      await page.mouse.click(x, y)
      if (shot && key === 'shoulder') await page.screenshot({ path: `${out}/${shot}-placing.png` })
      await page.getByRole('button', { name: `Set ${words[key].toLowerCase()} here` }).click()
    }
  }
  if (angle > 90) await page.getByText(facing === 1 ? 'Right' : 'Left', { exact: true }).click()
  if (shot) await page.screenshot({ path: `${out}/${shot}-placed.png`, fullPage: true })
  if (shot) {
    const seen = await stage
      .locator('path')
      .evaluateAll((all) => [...new Set(all.map((e) => getComputedStyle(e).stroke))])
    console.log(shot, 'colours', seen.join(' | '))
    await stage.screenshot({ path: `${out}/${palette}-${shot}-lines.png` })
  }
  const got = await page.getByLabel('Angle in degrees').inputValue()
  return Number(got)
}
const phone = { width: 412, height: 780 }
const runs = []
for (const variant of only ? [only] : ['A', 'B', 'C', 'D'])
  for (const [n, drawing] of drawings.entries())
    for (const floor of n === 3 ? ['level', 'line'] : ['level'])
      runs.push([variant, floor, drawing, phone, `${variant}${n}-${floor}`])
runs.push(['A', 'level', drawings[0], { width: 1280, height: 720 }, 'desktop-A'])
runs.push(['C', 'level', drawings[0], { width: 1280, height: 720 }, 'desktop-C'])
for (let i = 0; i < runs.length; i += 4)
  await Promise.all(
    runs.slice(i, i + 4).map(async ([variant, floor, drawing, size, shot]) => {
      const page = await open(variant, floor, size)
      const got = await measure(page, variant, floor, drawing, shot).catch((e) =>
        String(e).slice(0, 300),
      )
      // Level, the slant of the phone stays in the angle.
      const want = drawing[1] - (floor === 'level' ? drawing[3] * drawing[2] : 0)
      console.log(
        shot,
        'drawn',
        drawing[1],
        'slant',
        drawing[3],
        'got',
        got,
        'expected about',
        want,
      )
      await page.context().close()
    }),
  )
// The floor line that is added afterwards, and taken away again.
{
  const page = await open('A', 'level', phone)
  console.log('slanted photo, level floor:', await measure(page, 'A', 'level', drawings[3]))
  await page.getByRole('button', { name: /Add a floor line/ }).click()
  const d = dots(...drawings[3].slice(1))
  for (const key of ['floorLeft', 'floorRight']) {
    await page.evaluate(() => scrollTo(0, 0))
    await page.waitForTimeout(50)
    const b = await page.locator('.touch-none').first().boundingBox()
    const w = Math.min(b.width, b.height / 0.75)
    const x = b.x + (b.width - w) / 2 + d[key][0] * w
    const y = b.y + (b.height - w * 0.75) / 2 + d[key][1] * w * 0.75
    await page.mouse.click(x, y)
  }
  const field = page.getByLabel('Angle in degrees')
  console.log('floor line added:', await field.inputValue())
  await page.screenshot({ path: `${out}/floor-added.png`, fullPage: true })
  await page.getByRole('button', { name: 'Remove the floor line' }).click()
  console.log('floor line removed:', await field.inputValue())
  await page.context().close()
}
// Typing, arrow keys, the whole round, and a real file through the picker.
const page = await open('A', 'level', phone)
await page.screenshot({ path: `${out}/pick.png`, fullPage: true })
await measure(page, 'A', 'level', drawings[0])
const field = page.getByLabel('Angle in degrees')
for (const value of ['95', '-7', '50']) {
  await field.fill(value)
  await field.blur()
  console.log('typed', value, 'shows', await field.inputValue())
}
await page.getByRole('button', { name: /^Shoulder, / }).focus()
for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowDown')
console.log('after 10 arrow keys down', await field.inputValue())
await page.screenshot({ path: `${out}/keys.png` })
await page.getByRole('button', { name: 'Done' }).click()
await page.getByRole('button', { name: 'Measure it again' }).click()
await page.waitForTimeout(100)
console.log('second time starts at', JSON.stringify(await field.inputValue()))
await page.getByRole('button', { name: 'Another photo' }).click()
const jpeg = await page.evaluate(async () => {
  const c = document.createElement('canvas')
  c.width = 3000
  c.height = 4000
  const x = c.getContext('2d')
  x.fillStyle = '#7a9'
  x.fillRect(0, 0, 3000, 4000)
  x.fillStyle = '#fff'
  x.fillRect(1000, 1000, 400, 400)
  const b = await new Promise((r) => c.toBlob(r, 'image/jpeg'))
  return [...new Uint8Array(await b.arrayBuffer())]
})
const buffer = Buffer.from(jpeg)
await page
  .getByLabel('Photo to choose')
  .setInputFiles({ name: 'broken.heic', mimeType: 'image/heic', buffer: Buffer.from('nope') })
await page.getByText('cannot be opened here').waitFor()
await page
  .getByLabel('Photo to choose')
  .setInputFiles({ name: 'standing.jpg', mimeType: 'image/jpeg', buffer })
await page.locator('.touch-none').first().waitFor()
await page.screenshot({ path: `${out}/standing.png`, fullPage: true })
await page.getByRole('button', { name: /^☰/ }).click()
const [download] = await Promise.all([
  page.waitForEvent('download'),
  page.getByRole('button', { name: 'Save a 40 MB zip' }).click(),
])
await download.saveAs(`${out}/test-${only}.zip`)
await page.getByLabel('Zip', { exact: true }).setInputFiles(`${out}/test-${only}.zip`)
await page.getByText('files sound').waitFor()
await page.screenshot({ path: `${out}/bar.png` })
console.log(await page.locator('pre').innerText())
console.log('problems', problems)
await browser.close()
