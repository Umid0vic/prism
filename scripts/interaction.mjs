import { chromium } from '@playwright/test'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const host = process.argv[2] || 'http://127.0.0.1:4175'
  page.on('console', (m) => {
    if (/texImage2D|generateMipmap/.test(m.text())) console.warn(m.text())
  })
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    const read = HTMLImageElement.prototype.getBoundingClientRect
    const draw = WebGL2RenderingContext.prototype.drawArrays
    const add = window.addEventListener
    window.stats = { listeners: 0, reads: 0, draws: 0, frames: {} }
    window.addEventListener = function (type, ...args) {
      if (type === 'pointermove') stats.listeners++
      return add.call(this, type, ...args)
    }
    HTMLImageElement.prototype.getBoundingClientRect = function () {
      if (this.matches('.pg-scene')) stats.reads++
      return read.call(this)
    }
    WebGL2RenderingContext.prototype.drawArrays = function (...args) {
      stats.draws++
      return draw.apply(this, args)
    }
    window.requestAnimationFrame = (fn) =>
      raf((time) => {
        const start = performance.now()
        fn(time)
        stats.frames[time] = (stats.frames[time] || 0) + performance.now() - start
      })
  })
  for (let i = 0; i < 3; i++) {
    await page.goto(host + '/components', { waitUntil: 'domcontentloaded' })
    await page.getByText('Overlays', { exact: true }).first().click()
  }
  await page.goto(host + '/components', { waitUntil: 'networkidle' })
  const target = page.locator('.like').first()
  await target.scrollIntoViewIfNeeded()
  const r = await target.boundingBox()
  await page.waitForTimeout(1200)
  const report = () =>
    page.evaluate(() => {
      const { frames, ...counts } = stats
      const a = Object.values(frames).sort((a, b) => a - b)
      Object.assign(stats, { reads: 0, draws: 0, frames: {} })
      return {
        ...counts,
        frames: a.length,
        median: a[Math.floor(a.length / 2)],
        p95: a[Math.floor(a.length * 0.95)],
      }
    })
  await report()
  for (let i = 0; i < 60; i++) await page.mouse.move(r.x + 10 + i, r.y + 20)
  await page.waitForTimeout(1400)
  console.log('motion', await report())
  await page.waitForTimeout(1000)
  console.log('idle', await report())

  await page.goto(host + '/docs/button-group', { waitUntil: 'networkidle' })
  const group = page.locator('.pg-group')
  const center = group.getByRole('button', { name: 'Actual size' })
  await center.scrollIntoViewIfNeeded()
  await group.locator('canvas[data-ready]').first().waitFor()
  const box = await center.boundingBox()
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  const positions = () =>
    group.locator('.pg-face').evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect()
        return [rect.x + rect.width / 2, rect.width, rect.height]
      }),
    )
  const before = await positions()
  await report()
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 64, y, { steps: 30 })
  await page.waitForTimeout(700)
  const held = await positions()
  await page.mouse.up()
  await page.waitForTimeout(1400)
  console.log('group', { before, held, after: await positions(), cost: await report() })
  await page.waitForTimeout(1000)
  console.log('group idle', await report())
  await group.getByRole('button', { name: 'Increase zoom' }).press('Space')
  if ((await center.textContent()) !== '125%') throw Error('The zoom value did not change.')

  await page.setViewportSize({ width: 402, height: 874 })
  await page.goto(host + '/docs/sheet', { waitUntil: 'networkidle' })
  const opener = page.getByRole('button', { name: 'Open sheet' })
  await opener.click()
  const sheet = page.getByRole('dialog', { name: 'Photo details' })
  await sheet.locator('canvas[data-ready]').first().waitFor()
  await page.waitForTimeout(800)
  const medium = await sheet.boundingBox()
  await page.mouse.move(201, 452)
  await report()
  await page.mouse.down()
  await page.mouse.move(201, 190, { steps: 30 })
  const pull = await sheet.boundingBox()
  await page.mouse.up()
  await page.waitForTimeout(800)
  const large = await sheet.boundingBox()
  console.log('sheet', { medium, pull, large, cost: await report() })
  await page.waitForTimeout(1000)
  console.log('sheet idle', await report())
  if (Math.abs(medium.y - pull.y - 262) > 2 || large.y >= pull.y)
    throw Error('The sheet did not follow the drag.')
  const client = await page.context().newCDPSession(page)
  await client.send('Performance.enable')
  const taskTime = async () =>
    (await client.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value
  async function scrollCost(panel, name) {
    const body = panel.locator('.pg-panel-body')
    const header = panel.locator('.pg-sheet-header')
    const rest = await header.boundingBox()
    await report()
    const before = await taskTime()
    // Native wheel scroll, with no animation loop in the test or the header.
    await page.mouse.move(201, 440)
    for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 20)
    await page.waitForTimeout(250)
    const taskMs = ((await taskTime()) - before) * 1000
    const cost = await report()
    const offset = await body.evaluate((node) => node.scrollTop)
    if (
      offset < 300 ||
      !(await header.evaluate((node) => node.hasAttribute('data-edge'))) ||
      (await header.boundingBox()).y !== rest.y
    )
      throw Error('The list or header moved to an incorrect position.')
    await page.waitForTimeout(1000)
    console.log(name + ' scroll', { offset, taskMs, cost, idle: await report() })
    await body.evaluate((node) => {
      node.scrollTop = 0
    })
    await panel.locator('.pg-sheet-header:not([data-edge])').waitFor()
  }
  await scrollCost(sheet, 'sheet')
  const grip = sheet.locator('.pg-grabber')
  await grip.press('ArrowDown')
  await page.waitForTimeout(800)
  if (Math.abs((await sheet.boundingBox()).y - medium.y) > 1)
    throw Error('The sheet did not return to medium.')
  await grip.press('Escape')
  await sheet.waitFor({ state: 'detached' })

  await page.goto(host + '/docs/dialog', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Open dialog' }).click()
  const form = page.locator('dialog[data-form]')
  await form.waitFor()
  await page.waitForTimeout(800)
  const rest = await form.boundingBox()
  await page.mouse.move(201, rest.y + 37)
  await report()
  await page.mouse.down()
  await page.mouse.move(201, rest.y + 207, { steps: 30 })
  await page.waitForTimeout(200)
  const pulled = await form.boundingBox()
  await page.mouse.up()
  await page.waitForTimeout(800)
  const returned = await form.boundingBox()
  console.log('form', { rest, pulled, returned, cost: await report() })
  await page.waitForTimeout(1000)
  console.log('form idle', await report())
  if (Math.abs(pulled.y - rest.y - 170) > 2 || Math.abs(returned.y - rest.y) > 1)
    throw Error('The form did not follow the pull or return to its initial position.')
  await scrollCost(form, 'form')
  const touch = (type, y) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 201, y }] : [] })
  await touch('touchStart', rest.y + 37)
  for (let i = 1; i <= 17; i++) await touch('touchMove', rest.y + 37 + 10 * i)
  await page.waitForTimeout(200)
  const distance = (await form.boundingBox()).y - rest.y
  await touch('touchEnd')
  await page.waitForTimeout(800)
  console.log('form touch', { distance, cost: await report() })
  if (Math.abs(distance - 160) > 2 || Math.abs((await form.boundingBox()).y - rest.y) > 1)
    throw Error('The form did not follow the touch or return to its initial position.')
  await form.getByRole('textbox').fill('Lake Tahoe Park')
  await form.getByRole('button', { name: 'Done' }).click()
  await form.waitFor({ state: 'detached' })
} finally {
  await browser.close()
}
