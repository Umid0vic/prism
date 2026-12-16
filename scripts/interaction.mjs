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
} finally {
  await browser.close()
}
