import { fragment, vertex } from '@prism-glass/core'
import {
  bands,
  transmissionFrames,
  checkTransmission,
  contactFrames,
  checkContact,
} from './transmission.mjs'
import { PNG } from 'pngjs'
import { test, expect } from '@playwright/test'
const click = (page, name) => page.getByRole('button', { name, exact: true }).click()
const ready = (page) => page.locator('.widget canvas[data-ready]')
const frame = (page) =>
  page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
test('WebGL displaces the matched grid at the bevel, even with no blur or shine', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/playground')
  await expect(ready(page)).toBeVisible()
  await click(page, 'Grid')
  await click(page, 'Compare')
  await expect(page.getByText('Standard blur')).toBeVisible()
  const set = async (name, key) => page.getByRole('slider', { name, exact: true }).press(key)
  for (const name of ['Refraction', 'Dispersion', 'Blur', 'Specular']) await set(name, 'Home')
  const lens = page.locator('.specimen canvas[data-ready]')
  await expect(lens).toBeVisible()
  const pixels = async () => {
    await frame(page)
    return lens.evaluate((c) => {
      const x = c.getContext('2d')
      const line = (y) =>
        Array.from(x.getImageData(0, y, c.width, 1).data).filter((_, i) => i % 4 === 0)
      return line(Math.floor(c.height / 2))
    })
  }
  const zero = await pixels()
  expect(Math.max(...zero) - Math.min(...zero)).toBeGreaterThan(100)
  await set('Refraction', 'End')
  const bent = await pixels()
  expect(bent.slice(0, 27).some((n, i) => Math.abs(n - zero[i]) > 50)).toBe(true)
  expect(bent[Math.floor(bent.length / 2)]).toBe(zero[Math.floor(zero.length / 2)])
  await click(page, 'Reset optics')
  await expect(page.getByRole('slider', { name: 'Blur' })).toHaveValue('8')
})
test('player, drag, navigation, keyboard dialog, sheet, code and feedback', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/playground')
  await expect(ready(page)).toBeVisible()
  await click(page, 'Favorite')
  await expect(page.getByLabel('Favorite')).toHaveAttribute('aria-pressed', 'true')
  await click(page, 'Play')
  await click(page, 'Pause')
  await click(page, 'Next track')
  await expect(page.getByText('Ocean Eyes')).toBeVisible()
  const card = page.locator('.widget'),
    box = await card.boundingBox()
  await page.mouse.move(box.x + 80, box.y + 13)
  await page.mouse.down()
  await page.mouse.move(box.x + 125, box.y + 43)
  await page.mouse.up()
  expect((await card.boundingBox()).x).toBeCloseTo(box.x + 45)
  await click(page, 'Weather')
  await click(page, 'Kyoto')
  await expect(page.getByText('27°')).toBeVisible()
  await click(page, 'Components')
  await click(page, 'Sheet')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await click(page, 'Toast')
  await expect(page.getByRole('status').filter({ hasText: 'Changes saved' })).toBeVisible()
  await click(page, 'View code')
  await click(page, 'React Native')
  await expect(page.locator('pre')).toContainText('@prism-glass/native')
  await click(page, 'Close')
  expect(errors).toEqual([])
})
test('narrow viewport has working optics and a readable no-WebGL fallback', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      return name === 'webgl2' ? null : get.call(this, name, ...args)
    }
  })
  await page.setViewportSize({ width: 375, height: 720 })
  await page.goto('/playground')
  await click(page, 'Optics')
  await page.getByRole('switch', { name: 'Adaptive contrast' }).click()
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'false')
  await click(page, 'Close')
  await expect(ready(page)).toHaveCount(0)
  expect(await page.locator('.widget').evaluate((el) => getComputedStyle(el).backdropFilter)).toContain(
    'blur',
  )
  for (const name of ['Photos', 'Messages', 'Settings', 'Clock', 'Music']) {
    await click(page, name)
    await expect(page.locator('.widget')).toBeInViewport({ ratio: 0.99 })
  }
  await page.goto('/lens')
  await expect(page.getByText(/Showing fallback glass/)).toBeVisible()
})
test('standalone DOM lens and button create local displacement filters', async ({ page }) => {
  await page.goto('/fixture.html')
  await expect(page.locator('.pg-dom')).toHaveCount(2)
  await expect(page.locator('feDisplacementMap')).toHaveCount(6)
  const lens = page.locator('.pg-dom').first()
  expect(await lens.evaluate((el) => getComputedStyle(el).backdropFilter)).toContain('url')
  await expect(page.getByRole('button', { name: 'Standalone' })).toBeVisible()
})
test('a live DOM lens displaces the background and respects system preferences', async ({ page }) => {
  await page.goto('/fixture.html')
  const glass = page.locator('.pg').first()
  const layer = glass.locator('.pg-dom')
  await expect(layer).toBeVisible()
  await glass.hover({ position: { x: 40, y: 30 } })
  await expect.poll(() => glass.evaluate((el) => el.style.getPropertyValue('--pg-x'))).toBe('40px')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(() => glass.evaluate((el) => el.style.getPropertyValue('--pg-x'))).toBe('')
  const image = async () => PNG.sync.read(await glass.screenshot())
  const bent = await image()
  await layer.evaluate((el) => (el.style.backdropFilter = 'none'))
  const flat = await image()
  // The left shoulder crosses black and white stripes. Edge lighting stays on in both images.
  const row = Math.floor(bent.height / 2) * bent.width
  const delta = (x) => Math.abs(bent.data[4 * (row + x)] - flat.data[4 * (row + x)])
  expect(
    Array.from({ length: 32 }, (_, x) => delta(x + 2)).filter((d) => d > 60).length,
  ).toBeGreaterThan(3)
  // A missing vector field shifts the entire image. The center must stay put.
  expect(delta(130)).toBeLessThan(12)
  await page.emulateMedia({ contrast: 'more' })
  await expect(layer).toHaveCount(0)
  await expect(glass).toHaveCSS('backdrop-filter', 'none')
  await page.emulateMedia({ contrast: 'no-preference' })
  await expect(layer).toBeVisible()
})
test('the hero lens moves and springs home, the switch and selection have independent lenses', async ({
  page,
}) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/Umid0vic/prism',
  )
  const tile = page.locator('.crystal')
  await expect(tile.locator('canvas[data-ready]')).toBeVisible()
  const box = await tile.boundingBox()
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 180, y + 40)
  await expect.poll(async () => (await tile.boundingBox()).x).toBeLessThan(box.x - 110)
  await page.mouse.up()
  await expect
    .poll(async () => Math.abs((await tile.boundingBox()).x - box.x), { timeout: 8000 })
    .toBeLessThan(0.5)
  await click(page, 'Tune glass')
  await page.getByLabel('Magnification', { exact: true }).press('Home')
  await expect(page.getByRole('slider', { name: 'Magnification' })).toHaveValue('0')
  await click(page, 'Tune glass')
  await expect(page.locator('.pg-marker canvas[data-ready]')).toBeVisible()
  await click(page, 'Month')
  await expect(page.getByRole('button', { name: 'Month' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.pg-cap canvas[data-ready]')).toBeVisible()
  await page.getByRole('switch').click()
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'false')
  await page.getByRole('link', { name: 'Compare effects' }).click()
  await expect(page.getByText('Standard blur')).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Blur' })).toHaveValue('0')
  expect(errors).toEqual([])
})
test('installation, keyboard search and generated native code match the chosen material', async ({
  page,
}) => {
  await page.goto('/docs')
  const download = page.waitForEvent('download')
  await page.getByText('prism-glass-react-1.13.0.tgz', { exact: true }).click()
  const file = await download
  expect(await file.failure()).toBe(null)
  expect(file.suggestedFilename()).toBe('prism-glass-react-1.13.0.tgz')
  await page.keyboard.press('Control+k')
  await page.getByLabel('Search documentation').fill('segmented')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/docs\/segmented-control$/)
  await click(page, 'grid')
  await click(page, 'Optics')
  await page.getByRole('slider', { name: 'Depth' }).press('End')
  await click(page, 'Code')
  await click(page, 'React Native')
  const sample = page.locator('pre code')
  await expect(sample).toContainText('depth: 1')
  await expect(sample).toContainText("require('./grid.png')")
  await expect(sample).toContainText('@prism-glass/native')
  await click(page, 'Copy Example.tsx')
  await expect(page.getByText('Copied')).toBeVisible()
  await click(page, 'Use dark theme')
  await page.reload()
  await expect(page.locator('.site')).toHaveAttribute('data-theme', 'dark')
  await click(page, 'Code')
  await expect(page.locator('pre code')).toContainText('@prism-glass/native')
})
test('catalog filters, compact navigation and page links work on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 })
  await page.goto('/')
  await click(page, 'Menu')
  await page.getByRole('link', { name: 'Components', exact: true }).click()
  await expect(page.locator('.example-tile')).toHaveCount(28)
  await click(page, 'Overlays')
  await expect(page.locator('.example-tile')).toHaveCount(6)
  await click(page, 'Open sheet')
  await click(page, 'Done')
  await page.getByRole('link', { name: 'Dialog', exact: true }).click()
  await click(page, 'Browse documentation')
  await page.getByRole('link', { name: 'Glass scene', exact: true }).click()
  await expect(page.locator('h1')).toHaveText('Glass scene')
  await click(page, 'Code')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await page.goBack()
  await expect(page.locator('h1')).toHaveText('Dialog')
})

test('horizon stays sharp on the face, curls along each end, and tracks lens movement', async ({
  page,
}) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/lens')
  const glass = page.locator('.study-lens')
  const canvas = glass.locator('canvas[data-ready]')
  await expect(canvas).toBeVisible()
  await click(page, 'Refraction')
  await frame(page)
  const read = () =>
    canvas.evaluate((c) => {
      const ctx = c.getContext('2d')
      const { width: w, height: h } = c
      const box = c.getBoundingClientRect()
      const stage = c.closest('.study').getBoundingClientRect()
      const y = Math.round(((stage.top + stage.height / 2 - box.top) * h) / box.height)
      const rgb = ctx.getImageData(0, 0, w, h).data
      function red(x, y) {
        return rgb[4 * (y * w + Math.floor(x))]
      }
      return {
        center: [red(w / 2, y - 2), red(w / 2, y + 2)],
        sides: [red(0.019 * w, y + 4), red(0.981 * w, y + 4)],
        above: red(w / 2, 1),
        below: red(w / 2, h - 2),
        firstDark: Array.from({ length: h }, (_, i) => red(w / 2, i)).findIndex(
          (r, i) => i > h * 0.1 && r < 110,
        ),
      }
    })
  const before = await read()
  expect(before.center[0] - before.center[1]).toBeGreaterThan(95)
  expect(Math.min(...before.sides)).toBeGreaterThan(135)
  expect(before.below - before.above).toBeGreaterThan(75)
  await glass.focus()
  await page.keyboard.down('ArrowDown')
  await expect.poll(async () => before.firstDark - (await read()).firstDark).toBeGreaterThan(30)
  await page.keyboard.up('ArrowDown')
  await expect.poll(async () => (await read()).firstDark).toEqual(before.firstDark)
  await click(page, 'Blur')
  await expect(canvas).toHaveCount(0)
  await click(page, 'Glass')
  await expect(canvas).toBeVisible()
  await click(page, 'dusk')
  await click(page, 'Player')
  await click(page, 'Favorite')
  await expect(page.getByLabel('Favorite')).toHaveAttribute('aria-pressed', 'true')
  await expect(canvas).toBeVisible()
  expect(errors).toEqual([])
})

test('lens study flexes, recenters and stays in bounds on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/lens')
  const lens = page.locator('.study-lens')
  await expect(lens.locator('canvas[data-ready]')).toBeVisible()
  const box = await lens.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 74)
  await expect.poll(async () => (await lens.boundingBox()).y).toBeGreaterThan(box.y + 40)
  await page.mouse.up()
  await expect.poll(async () => Math.abs((await lens.boundingBox()).y - box.y)).toBeLessThan(0.5)
  await click(page, 'Player')
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible()
  await expect(lens).toBeInViewport({ ratio: 0.99 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('the site uses one live optical scene and keeps the gallery isolated', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const canvas = (selector) => page.locator(selector + ' canvas[data-ready]')
  const rail = canvas('.rail-base')
  for (const selector of [
    '.rail-base',
    '.rail-lens',
    '.find',
    '.theme',
    '.inspect-button',
    '.scene-picker',
    '.hero-links .action-dark',
  ]) {
    await expect(canvas(selector)).toBeVisible()
  }
  const pixels = () => rail.evaluate((el) => el.toDataURL())
  const first = await pixels()
  await click(page, 'Use surf background')
  await expect(page.locator('.site')).toHaveAttribute('data-landscape', 'surf')
  await expect(rail).toBeVisible()
  await frame(page)
  const second = await pixels()
  expect(second !== first).toBe(true)
  await click(page, 'Tune glass')
  await page.getByRole('slider', { name: 'Blur', exact: true }).press('End')
  await expect(page.locator('.rail-base')).toHaveCSS('--pg-blur', '32px')
  await frame(page)
  expect((await pixels()) !== second).toBe(true)
  await expect(page.locator('.example-tile .like .pg')).not.toHaveCSS('--pg-blur', '32px')
  await click(page, 'Close optics')
  await page.getByRole('link', { name: 'Button', exact: true }).click()
  await expect(canvas('.doc-rail')).toBeVisible()
  await expect(page.locator('.preview-tabs')).toHaveCSS('--pg-blur', '32px')
  await expect(page.locator('.site')).toHaveAttribute('data-landscape', 'surf')
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('combobox', { name: 'Search documentation' })).toBeFocused()
  await page.keyboard.type('switch')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/docs\/switch$/)
})

test('Inspect shows source for real controls, their scene, and gallery usage without activating them', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await click(page, 'Inspect UI')
  await click(page, 'Search docs')
  const dialog = page.getByRole('dialog', { name: 'Component source' })
  const code = dialog.locator('code')
  await expect(code).toContainText('function SearchTrigger(')
  await expect(code).toContainText('<Button')
  await click(page, 'Dialog')
  await expect(code).toContainText('function SearchDialog(')
  await expect(code).toContainText('<TextField')
  await click(page, 'Site scene')
  await expect(code).toContainText('<GlassScene')
  await expect(code).toContainText('optics={settings}')
  await click(page, 'Copy main.tsx')
  await expect(dialog.getByText('Copied')).toBeVisible()
  await page.keyboard.press('Escape')
  await click(page, 'Inspect UI')
  await click(page, 'Favorite')
  await expect(code).toContainText('@prism-glass/react')
  await expect(dialog).toContainText('Minimal usage')
  await page.keyboard.press('Escape')
  await expect(page.locator('.like')).toHaveAttribute('aria-pressed', 'false')
  await click(page, 'Inspect UI')
  await click(page, 'Use dark theme')
  await expect(code).toContainText('function ThemeButton(')
  await expect(page.locator('.site')).toHaveAttribute('data-theme', 'light')
  await dialog.getByRole('link', { name: 'Open documentation' }).click()
  await expect(page).toHaveURL(/docs\/icon-button$/)
  await expect(dialog).toHaveCount(0)
})

test('phone tuning keeps the lens visible and the inspect shortcut is keyboard operable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 720 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await click(page, 'Tune glass')
  const controls = await page.locator('.hero-controls').boundingBox()
  const crystal = page.locator('.crystal')
  expect(controls.y + controls.height).toBeLessThan((await crystal.boundingBox()).y)
  await expect(crystal).toBeInViewport({ ratio: 1 })
  await click(page, 'Close optics')
  await click(page, 'Inspect UI')
  await crystal.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Component source' }).locator('code')).toContainText(
    'function Crystal(',
  )
  await page.keyboard.press('Escape')
  await click(page, 'Inspect UI')
  await click(page, 'Menu')
  await expect(page.getByRole('dialog', { name: 'Component source' }).locator('code')).toContainText(
    '<Sheet',
  )
  await expect(page.getByRole('dialog', { name: 'Navigation' })).toHaveCount(0)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(375)
})

test('navigation, toolbar, stepper, search, list and sheet work by keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/components')
  const button = (name) => page.getByRole('button', { name, exact: true })
  await button('Next place').press('Enter')
  await expect(page.getByRole('group', { name: 'Kyoto' })).toBeVisible()
  await button('Zoom in').press('Space')
  await expect(button('Reset zoom')).toHaveText('75%')
  await button('Decrease guests').press('Enter')
  await expect(button('Decrease guests')).toBeDisabled()
  await button('Increase guests').press('Enter')
  await expect(page.getByText('2 guests')).toBeVisible()
  const field = page.getByRole('searchbox', { name: 'Search photos' })
  await field.fill('Alps')
  await button('Clear search').press('Enter')
  await expect(field).toBeFocused()
  await expect(field).toHaveValue('')
  await button('Favorites Private album').press('Enter')
  await expect(button('Favorites 12 photos')).toBeVisible()
  await button('Photo actions').press('Enter')
  const panel = page.getByRole('dialog', { name: 'Photo actions' })
  await expect(panel).toBeVisible()
  await expect(panel).toHaveCSS('animation-name', 'none')
  await expect(button('Remove favorite')).toBeDisabled()
  await panel.getByRole('button', { name: 'Favorite', exact: true }).click()
  await expect(panel).toHaveCount(0)
  await expect(button('Favorited')).toBeFocused()
  await click(page, 'Favorited')
  await click(page, 'Remove favorite')
  await expect(button('Photo actions')).toBeFocused()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})

test('card switches between clear and regular glass', async ({ page }) => {
  await page.goto('/docs/card')
  const card = page.locator('.forecast')
  await expect(card).toHaveCSS('--pg-blur', '3.5px')
  await click(page, 'Clear glass')
  await expect(card).toHaveCSS('--pg-blur', '1.5px')
  await click(page, 'Clear glass')
  await expect(card).toHaveCSS('--pg-blur', '3.5px')
})

test('the tab lens stretches through intermediate frames, reverses and respects reduced motion', async ({
  page,
}) => {
  await page.goto('/docs/tab-bar')
  const row = page.getByRole('group', { name: 'Destinations' })
  const lens = row.locator('.pg-marker')
  await expect(lens).toBeVisible()
  const frames = await row.evaluate(async (el) => {
    const lens = el.querySelector('.pg-marker')
    const buttons = el.querySelectorAll('button')
    const samples = []
    buttons[2].click()
    for (let i = 0; i < 8; i++) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      samples.push([lens.offsetWidth, lens.style.clipPath])
    }
    const before = lens.getBoundingClientRect().x
    buttons[0].click()
    await Promise.resolve()
    return {
      samples,
      before,
      after: lens.getBoundingClientRect().x,
      max: Math.max(...Array.from(buttons, (b) => b.offsetWidth)),
    }
  })
  expect(frames.samples.some(([w, clip]) => w > frames.max + 5 && clip.startsWith('path('))).toBe(true)
  expect(frames.after).toBeCloseTo(frames.before)
  const offset = () =>
    row.evaluate((el) =>
      Math.abs(
        el.querySelector('.pg-marker').getBoundingClientRect().x -
          el.querySelector('[aria-pressed=true]').getBoundingClientRect().x,
      ),
    )
  await expect.poll(offset).toBeLessThan(1)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await row.getByRole('button', { name: 'Profile' }).press('Space')
  expect(await offset()).toBeLessThan(1)
  await expect(lens).toHaveCSS('clip-path', 'none')
})

test('a held segment previews without committing and retracts when canceled', async ({ page }) => {
  await page.goto('/docs/segmented-control')
  const row = page.getByRole('group', { name: 'Period' })
  await row.scrollIntoViewIfNeeded()
  const lens = row.locator('.pg-marker')
  const week = row.getByRole('button', { name: 'Week' })
  const day = row.getByRole('button', { name: 'Day' })
  await expect(lens).toBeVisible()
  const rest = await lens.boundingBox()
  const target = await day.boundingBox()
  const center = target.x + target.width / 2
  await page.mouse.move(center, target.y + target.height / 2)
  await page.mouse.down()
  await expect.poll(async () => (await lens.boundingBox()).height).toBeGreaterThan(rest.height + 2)
  await expect
    .poll(async () => {
      const box = await lens.boundingBox()
      return Math.abs(box.x + box.width / 2 - center)
    })
    .toBeLessThan(1)
  await expect(week).toHaveAttribute('aria-pressed', 'true')
  expect(
    await week.locator('.pg-choice-content').evaluate((el) => parseFloat(el.style.translate)),
  ).toBeLessThan(0)
  await page.mouse.move(center, target.y - 30)
  await page.mouse.up()
  await expect.poll(async () => Math.abs((await lens.boundingBox()).x - rest.x)).toBeLessThan(1)
  await expect(week.locator('.pg-choice-content')).toHaveCSS('translate', 'none')
  await expect(week).toHaveAttribute('aria-pressed', 'true')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.mouse.move(center, target.y + target.height / 2)
  await page.mouse.down()
  expect((await lens.boundingBox()).height).toBeCloseTo(rest.height)
  await expect(week.locator('.pg-choice-content')).toHaveCSS('translate', 'none')
  await page.mouse.up()
  await expect(day).toHaveAttribute('aria-pressed', 'true')
})

test('drag across segments to preview, commit once on release and cancel outside', async ({ page }) => {
  await page.goto('/docs/segmented-control')
  const row = page.getByRole('group', { name: 'Period' })
  await row.scrollIntoViewIfNeeded()
  const week = row.getByRole('button', { name: 'Week' })
  const day = row.getByRole('button', { name: 'Day' })
  await row.evaluate((el) => {
    el.dataset.calls = '0'
    el.addEventListener('click', (e) => {
      if (e.target.closest('button')) el.dataset.calls = String(Number(el.dataset.calls) + 1)
    })
  })
  const a = await week.boundingBox(),
    b = await day.boundingBox()
  await page.mouse.move(a.x + a.width / 2, a.y + 20)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + 20, { steps: 5 })
  await expect(week).toHaveAttribute('aria-pressed', 'true')
  await page.mouse.up()
  await expect(day).toHaveAttribute('aria-pressed', 'true')
  await page.mouse.down()
  await page.mouse.move(a.x + a.width / 2, a.y + 20, { steps: 4 })
  await page.mouse.move(a.x + a.width / 2, a.y - 40)
  await page.mouse.up()
  await expect(day).toHaveAttribute('aria-pressed', 'true')
  await expect(row).toHaveAttribute('data-calls', '1')
})

test('toolbar folds to its toggle and restores keyboard access', async ({ page }) => {
  await page.goto('/docs/toolbar')
  const tools = page.getByRole('group', { name: 'Photo tools' })
  await tools.getByRole('button', { name: 'Hide photo tools' }).press('Space')
  await expect(tools.getByRole('button')).toHaveCount(1)
  await expect.poll(async () => (await tools.boundingBox()).width).toBeLessThan(55)
  await tools.getByRole('button', { name: 'Show photo tools' }).press('Enter')
  await expect.poll(async () => (await tools.boundingBox()).width).toBeGreaterThan(180)
  await tools.getByRole('button', { name: 'Zoom in' }).press('Space')
  await expect(tools.getByRole('button', { name: 'Reset zoom' })).toHaveText('75%')
})

test('light menus and sheets keep a light background with increased contrast', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', contrast: 'more' })
  await page.goto('/docs/menu')
  await click(page, 'Sort by Date')
  const menu = page.locator('.pg-panel-menu > .pg')
  await expect(menu).toHaveCSS('background-color', 'rgb(242, 242, 247)')
  await expect(menu).toHaveCSS('color', 'rgb(17, 18, 26)')
  await page.goto('/docs/sheet')
  await click(page, 'Open sheet')
  const sheet = page.locator('.pg-dialog[data-expandable] > .pg')
  await expect(sheet).toHaveCSS('background-color', 'rgb(242, 242, 247)')
  await expect(sheet).toHaveCSS('color', 'rgb(17, 17, 17)')
})

test('menu opens over its source, supports keys and returns focus', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 720 })
  await page.goto('/docs/menu')
  const trigger = page.getByRole('button', { name: 'Sort by Date' })
  await trigger.press('Enter')
  const menu = page.getByRole('menu', { name: 'Sort photos' })
  await expect(menu.getByRole('menuitemcheckbox', { name: 'Date' })).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(menu.getByRole('menuitemcheckbox', { name: 'Size' })).toBeFocused()
  await page.keyboard.press('n')
  await expect(menu.getByRole('menuitemcheckbox', { name: 'Name' })).toBeFocused()
  await page.keyboard.press('Enter')
  const next = page.getByRole('button', { name: 'Sort by Name' })
  await expect(next).toBeFocused()
  await next.click()
  await expect(menu.getByRole('menuitemcheckbox', { name: 'Name' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(page.locator('.pg-panel-menu')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)')
  const [panel, button] = await Promise.all([menu.boundingBox(), next.boundingBox()])
  expect(panel.y).toBeLessThan(button.y + button.height)
  expect(panel.y + panel.height).toBeGreaterThan(button.y)
  await page.mouse.click(2, 2)
  await expect(next).toBeFocused()
})

test('alert protects destructive choice, popover fits the viewport and sheet follows a drag', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 720 })
  await page.goto('/docs/alert')
  await click(page, 'Remove photo')
  const alert = page.getByRole('alertdialog')
  await expect(alert.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.mouse.click(2, 2)
  await expect(alert).toBeVisible()
  await click(page, 'Remove')
  await expect(alert).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Restore photo' })).toBeVisible()
  await page.goto('/docs/popover')
  await click(page, 'Photo details')
  const popup = page.getByRole('dialog', { name: 'Photo details' })
  await expect(popup).toHaveAttribute('data-pointer', /top|bottom/)
  await page.setViewportSize({ width: 310, height: 320 })
  await expect(popup).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)')
  const box = await popup.boundingBox()
  expect(box.x + box.width).toBeLessThanOrEqual(310)
  expect(box.y + box.height).toBeLessThanOrEqual(320)
  await page.keyboard.press('Escape')
  await expect(popup).toHaveCount(0)
  await page.setViewportSize({ width: 375, height: 720 })
  await page.goto('/docs/sheet')
  await click(page, 'Open sheet')
  const grabber = page.locator('.pg-grabber')
  await grabber.hover()
  const grip = await grabber.boundingBox()
  await page.mouse.down()
  await page.mouse.move(grip.x + grip.width / 2, grip.y + 128, { steps: 5 })
  await page.mouse.up()
  await expect(grabber).toHaveCount(0)
})

test('sheet reverses mid-flight, then scrolls content independently of its handle', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 720 })
  await page.goto('/fixture.html')
  const trigger = page.getByRole('button', { name: 'Long sheet' })
  const sheet = page.getByRole('dialog', { name: 'Long sheet' })
  await trigger.focus()
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 2000))
  await trigger.press('Enter')
  await page.clock.runFor(64)
  const width = await sheet.evaluate((d) => d.getBoundingClientRect().width)
  expect(width).toBeGreaterThan(100)
  expect(width).toBeLessThan(350)
  await page.keyboard.press('Escape')
  await page.clock.runFor(600)
  await expect(trigger).toBeFocused()
  await trigger.press('Enter')
  await page.clock.runFor(600)
  const grip = sheet.locator('.pg-grabber')
  const before = await grip.boundingBox()
  const body = sheet.locator('.pg-panel-body')
  expect(
    await body.evaluate((el) => {
      el.scrollTop = 500
      return el.scrollTop
    }),
  ).toBe(500)
  expect(await grip.boundingBox()).toEqual(before)
})

test.describe('GlassGroup', () => {
  test.use({ hasTouch: true })

  test('cards join and separate while their actions and hit targets stay independent', async ({
    page,
  }) => {
    await page.goto('/docs/glass-group')
    const group = page.getByRole('group', { name: 'Photo albums' })
    const first = group.getByRole('button', { name: 'Favorite Tahoe' })
    const second = group.getByRole('button', { name: 'Favorite Big Sur' })
    await group.scrollIntoViewIfNeeded()
    const canvas = group.locator('canvas[data-ready]')
    await expect(canvas).toHaveCount(1)
    // The two equally sized cards straddle the center of the padded canvas.
    const bridge = () =>
      canvas.evaluate((c) => c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data[3])
    expect(await bridge()).toBe(0)
    const a = await first.boundingBox()
    const b = await second.boundingBox()
    const touch = {
      pointerType: 'touch',
      pointerId: 7,
      isPrimary: true,
      clientX: a.x + a.width / 2,
      clientY: a.y + a.height / 2,
      button: 0,
    }
    await first.dispatchEvent('pointerdown', touch)
    await expect.poll(bridge).toBe(255)
    await expect
      .poll(async () => (await second.locator('.pg-card').boundingBox()).x)
      .toBeLessThan(b.x - 1)
    expect(await first.boundingBox()).toEqual(a)
    expect(await second.boundingBox()).toEqual(b)
    await first.dispatchEvent('pointermove', { ...touch, clientX: a.x - 48 })
    await expect.poll(bridge).toBe(0)
    await first.dispatchEvent('pointermove', touch)
    await expect.poll(bridge).toBe(255)
    await first.dispatchEvent('pointercancel', touch)
    await expect.poll(bridge).toBe(0)
    await expect(first).toHaveAttribute('aria-pressed', 'true')

    await first.tap()
    await expect(first).toHaveAttribute('aria-pressed', 'false')
    await expect(second).toHaveAttribute('aria-pressed', 'false')
    await first.press('ArrowRight')
    await expect(second).toBeFocused()
    await page.keyboard.down('Space')
    await expect.poll(bridge).toBe(255)
    await page.keyboard.up('Space')
    await expect(second).toHaveAttribute('aria-pressed', 'true')
    await expect(first).toHaveAttribute('aria-pressed', 'false')

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect.poll(bridge).toBe(0)
    await page.keyboard.down('Space')
    await frame(page)
    await expect(first.locator('.pg-card')).toHaveCSS('transform', 'none')
    await expect(second.locator('.pg-card')).toHaveCSS('transform', 'none')
    expect(await bridge()).toBe(0)
    await page.keyboard.up('Space')
    await expect(second).toHaveAttribute('aria-pressed', 'false')
  })
})

test('button group separates visual faces and keeps hit targets stable', async ({ page }) => {
  await page.goto('/docs/button-group')
  const row = page.locator('.pg-group')
  const center = row.getByRole('button', { name: 'Actual size' })
  const plus = row.getByRole('button', { name: 'Increase zoom' })
  await expect(row.locator('canvas[data-ready]')).toHaveCount(1)
  await center.scrollIntoViewIfNeeded()
  const boxes = () =>
    row.evaluate((node) =>
      Array.from(node.querySelectorAll('button'), (button) => {
        const face = button.querySelector('.pg-face').getBoundingClientRect()
        const hit = button.getBoundingClientRect()
        return {
          offset: face.x + face.width / 2 - hit.x - hit.width / 2,
          scale: face.width / hit.width,
        }
      }),
    )
  const initial = await center.boundingBox()
  const x = initial.x + initial.width / 2,
    y = initial.y + initial.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 64, y, { steps: 5 })
  await expect.poll(async () => (await boxes())[2].offset).toBeGreaterThan(8)
  const held = await boxes()
  expect(held[0].offset).toBeLessThan(-1)
  expect(held[1].scale).toBeGreaterThan(1.05)
  expect(await center.boundingBox()).toEqual(initial)
  await page.mouse.move(x - 64, y, { steps: 4 })
  await expect.poll(async () => (await boxes())[0].offset).toBeLessThan(-8)
  await page.mouse.up()
  await expect(center).toHaveText('100%')
  await expect
    .poll(async () => Math.max(...(await boxes()).map((b) => Math.abs(b.offset))))
    .toBeLessThan(0.02)
  await plus.press('Space')
  await expect(center).toHaveText('125%')
  await center.focus()
  await page.keyboard.down('Space')
  await expect.poll(async () => (await boxes())[2].offset).toBeGreaterThan(2)
  await page.keyboard.up('Space')
  await expect(center).toHaveText('100%')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 35, y)
  await expect.poll(async () => (await boxes())[1].scale).toBe(1)
  await page.mouse.up()
})

test('touch cancellation releases the group and ignores secondary touches', async ({ page }) => {
  await page.goto('/docs/button-group')
  const item = page.getByRole('button', { name: 'Actual size' })
  const face = item.locator('.pg-face')
  const touch = {
    pointerType: 'touch',
    pointerId: 8,
    isPrimary: true,
    clientX: 80,
    clientY: 120,
    button: 0,
  }
  await item.dispatchEvent('pointerdown', touch)
  await item.dispatchEvent('pointermove', { ...touch, clientX: 145 })
  await item.dispatchEvent('pointerup', { ...touch, pointerId: 9, isPrimary: false })
  await expect
    .poll(() => face.evaluate((n) => new DOMMatrix(getComputedStyle(n).transform).m41))
    .toBeGreaterThan(7)
  await item.dispatchEvent('pointercancel', touch)
  await expect(face).toHaveCSS('transform', 'none')
})

test('a late image decode cannot upload a detached preview', async ({ page }) => {
  await page.addInitScript(() => {
    const decode = HTMLImageElement.prototype.decode
    const upload = WebGL2RenderingContext.prototype.texImage2D
    window.pending = []
    window.invalid = []
    HTMLImageElement.prototype.decode = async function () {
      await decode.call(this)
      if (this.closest('.example-tile')) await new Promise((resolve) => window.pending.push(resolve))
    }
    WebGL2RenderingContext.prototype.texImage2D = function (...args) {
      const img = args.at(-1)
      if (img instanceof HTMLImageElement && (!img.isConnected || !img.complete || !img.naturalWidth))
        window.invalid.push(img.src)
      return upload.apply(this, args)
    }
  })
  await page.goto('/components')
  await page.waitForFunction(() => window.pending.length > 0)
  await click(page, 'Overlays')
  await expect(page.locator('.example-tile')).toHaveCount(6)
  await page.evaluate(() => window.pending.splice(0).forEach((resolve) => resolve()))
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve())))
  expect(await page.evaluate(() => window.invalid)).toEqual([])
})

test('the icon pair shares a single rim only during contact', async ({ page }) => {
  await page.goto('/docs/icon-button')
  const row = page.getByRole('group', { name: 'Photo tools' })
  const heart = row.getByRole('button', { name: 'Like photo' })
  const bookmark = row.getByRole('button', { name: 'Bookmark' })
  await heart.scrollIntoViewIfNeeded()
  const canvas = row.locator('canvas[data-ready]')
  await expect(canvas).toHaveCount(1)
  const bridge = () =>
    canvas.evaluate((node) => {
      const rect = node.getBoundingClientRect()
      const [a, b] = Array.from(node.parentElement.querySelectorAll('button'), (el) =>
        el.getBoundingClientRect(),
      )
      const ctx = node.getContext('2d')
      const alpha = (dy) =>
        ctx.getImageData(
          (((a.right + b.left) / 2 - rect.x) * node.width) / rect.width,
          node.height / 2 + (dy * node.height) / rect.height,
          1,
          1,
        ).data[3]
      return [alpha(0), alpha(18)]
    })
  expect(await bridge()).toEqual([0, 0])
  const box = await heart.boundingBox()
  await heart.focus()
  await page.keyboard.down('Space')
  await expect.poll(bridge).toEqual([255, 0])
  await page.keyboard.up('Space')
  await expect(heart).toHaveAttribute('aria-pressed', 'true')
  await expect(bookmark).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(bridge).toEqual([0, 0])
  const touch = {
    pointerType: 'touch',
    pointerId: 17,
    isPrimary: true,
    clientX: box.x + 30,
    clientY: box.y + 24,
    button: 0,
  }
  await heart.dispatchEvent('pointerdown', touch)
  await expect.poll(bridge).toEqual([255, 0])
  await heart.dispatchEvent('pointermove', { ...touch, clientX: box.x - 40 })
  await expect.poll(bridge).toEqual([0, 0])
  await heart.dispatchEvent('pointermove', touch)
  await expect.poll(bridge).toEqual([255, 0])
  await heart.dispatchEvent('pointercancel', touch)
  await expect.poll(bridge).toEqual([0, 0])
  expect(await heart.boundingBox()).toEqual(box)
  await expect(heart).toHaveAttribute('aria-pressed', 'true')
})

test('expandable sheet interrupts its spring, cancels and returns focus', async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 874 })
  await page.goto('/docs/sheet')
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 2000))
  const trigger = page.getByRole('button', { name: 'Open sheet' })
  await trigger.press('Enter')
  await page.clock.runFor(650)
  const grip = page.locator('.pg-grabber')
  const panel = page.getByRole('dialog', { name: 'Photo details' })
  const start = await panel.boundingBox()
  expect(start.y).toBeCloseTo(415.15, 0)
  await grip.press('ArrowUp')
  await page.clock.runFor(64)
  const moving = await panel.boundingBox()
  expect(moving.y).toBeLessThan(start.y - 25)
  expect(moving.y).toBeGreaterThan(30)
  await page.mouse.move(201, moving.y + 30)
  await page.mouse.down()
  await page.mouse.move(201, moving.y + 80)
  await page.clock.runFor(250)
  expect((await panel.boundingBox()).y).toBeCloseTo(moving.y + 50, 0)
  await grip.dispatchEvent('pointercancel', { pointerId: 1 })
  await page.mouse.up()
  await page.clock.runFor(800)
  expect((await panel.boundingBox()).y).toBeCloseTo(12, 0)
  await expect(grip).toHaveAttribute('aria-expanded', 'true')
  await grip.press('Home')
  await page.clock.runFor(800)
  expect(await panel.boundingBox()).toEqual(start)
  await grip.press('Enter')
  await page.clock.runFor(800)
  await expect(grip).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await page.clock.runFor(800)
  await expect(trigger).toBeFocused()
})

test('touch expands from the list, scrolls and then collapses with reduced motion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 402, height: 874 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/docs/sheet')
  await click(page, 'Open sheet')
  const drag = await touchDrag(page)
  const grip = page.locator('.pg-grabber')
  const body = page.locator('.pg-panel-body')
  await drag(730, 435)
  await expect(grip).toHaveAttribute('aria-expanded', 'true')
  expect(await body.evaluate((n) => n.scrollTop)).toBe(0)
  await drag(700, 415)
  await expect.poll(() => body.evaluate((n) => n.scrollTop)).toBeGreaterThan(60)
  await expect(grip).toHaveAttribute('aria-expanded', 'true')
  await drag(40, 345)
  await expect(grip).toHaveAttribute('aria-expanded', 'false')
  await page.setViewportSize({ width: 402, height: 450 })
  await expect(grip).toBeInViewport()
  await click(page, 'Done')
  await expect(grip).toHaveCount(0)
})

test('form adapts to viewport and appearance, keeps focus and commits only on Done', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' })
  await page.goto('/docs/dialog')
  const trigger = page.getByRole('button', { name: 'Open dialog' })
  await trigger.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Photo details' })
  const title = dialog.getByRole('heading', { name: 'Photo details' })
  const field = dialog.getByRole('textbox', { name: 'Photo title' })
  const favorite = dialog.getByRole('switch')
  await expect(title).toBeVisible()
  expect(await dialog.boundingBox()).toEqual({ x: 370, y: 90, width: 540, height: 620 })
  await expect(dialog.locator('> .pg')).toHaveCSS('background-color', 'rgb(242, 242, 247)')
  await expect(dialog.locator('.pg-grabber')).toHaveCount(0)
  await field.fill('Golden hour')
  await page.setViewportSize({ width: 402, height: 874 })
  await expect.poll(() => dialog.boundingBox()).toEqual({ x: 0, y: 12, width: 402, height: 862 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await expect(dialog.locator('> .pg')).toHaveCSS('background-color', 'rgb(28, 28, 30)')
  await page.setViewportSize({ width: 402, height: 408 })
  await expect(field).toBeFocused()
  await expect(field).toBeInViewport()
  await favorite.press('Space')
  await dialog.getByText('Photo 24', { exact: true }).scrollIntoViewIfNeeded()
  await expect(title).toBeInViewport()
  await dialog.getByRole('button', { name: 'Done' }).press('Enter')
  await expect(trigger).toBeFocused()
  await trigger.press('Enter')
  await expect(favorite).toHaveAttribute('aria-checked', 'true')
  await expect(field).toHaveValue('Golden hour')
  await field.fill('Discard')
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await trigger.press('Enter')
  await expect(field).toHaveValue('Golden hour')
  await dialog.getByRole('button', { name: 'Close' }).press('Enter')
  await expect(trigger).toBeFocused()
})

test('form follows the finger through interruption, cancellation and dismissal', async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 874 })
  await page.goto('/docs/dialog')
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 2000))
  const trigger = page.getByRole('button', { name: 'Open dialog' })
  await trigger.press('Enter')
  await page.clock.runFor(750)
  const panel = page.getByRole('dialog', { name: 'Photo details' })
  const title = panel.getByRole('heading')
  await page.mouse.move(201, 49)
  await page.mouse.down()
  await page.mouse.move(201, 219)
  expect((await panel.boundingBox()).y).toBeCloseTo(182, 0)
  await page.clock.runFor(130)
  await page.mouse.up()
  await page.clock.runFor(64)
  const moving = (await panel.boundingBox()).y
  expect(moving).toBeGreaterThan(30)
  expect(moving).toBeLessThan(182)
  await page.mouse.move(201, moving + 37)
  await page.mouse.down()
  await page.mouse.move(201, moving + 97)
  await page.clock.runFor(300)
  expect((await panel.boundingBox()).y).toBeCloseTo(moving + 60, 0)
  await title.dispatchEvent('pointercancel', { pointerId: 1 })
  await page.mouse.up()
  await page.clock.runFor(800)
  expect((await panel.boundingBox()).y).toBeCloseTo(12, 0)
  await page.mouse.move(201, 49)
  await page.mouse.down()
  await page.mouse.move(201, 629)
  await page.mouse.up()
  await page.clock.runFor(800)
  await expect(trigger).toBeFocused()
})

async function touchDrag(page) {
  const client = await page.context().newCDPSession(page)
  return async (from, to, held) => {
    const send = (type, y) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 175, y }] : [] })
    await send('touchStart', from)
    for (let i = 1; i <= 12; i++) await send('touchMove', from + ((to - from) * i) / 12)
    await held?.()
    await send('touchEnd')
  }
}

test('touch scroll leaves the form header fixed and a header drag closes it', async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 874 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/docs/dialog')
  await click(page, 'Open dialog')
  const drag = await touchDrag(page)
  const panel = page.getByRole('dialog', { name: 'Photo details' })
  const title = panel.getByRole('heading')
  const start = await title.boundingBox()
  await drag(49, 219, async () => {
    expect((await panel.boundingBox()).y).toBeCloseTo(172, 0)
    await page.waitForTimeout(120)
  })
  expect((await panel.boundingBox()).y).toBeCloseTo(12, 0)
  await drag(460, 195)
  await expect
    .poll(() => panel.locator('.pg-panel-body').evaluate((n) => n.scrollTop))
    .toBeGreaterThan(60)
  expect(await title.boundingBox()).toEqual(start)
  await drag(49, 629)
  await expect(panel).toHaveCount(0)
})

for (const kind of ['sheet', 'dialog']) {
  test(kind + ' shows rows under the header and respects transparency and focus', async ({ page }) => {
    await page.setViewportSize({ width: 402, height: 874 })
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' })
    await page.goto('/docs/' + kind)
    await click(page, 'Open ' + kind)
    const panel = page.getByRole('dialog', { name: 'Photo details' })
    const header = panel.locator('.pg-sheet-header')
    const body = panel.locator('.pg-panel-body')
    if (kind === 'sheet') await panel.locator('.pg-grabber').press('End')
    await expect(header).toHaveCSS('color', 'rgb(17, 17, 17)')
    await expect(header).toHaveCSS('backdrop-filter', 'none')
    const rest = await header.boundingBox()
    const field = panel.getByRole('textbox')
    await body.evaluate((node) => {
      node.scrollTop = 94
    })
    await expect(header).toHaveCSS('backdrop-filter', 'blur(2px)')
    expect((await field.boundingBox()).y).toBeLessThan(rest.y + rest.height)
    await body.evaluate((node) => {
      node.scrollTop = 258
    })
    const row = panel.getByText('Photo 2', { exact: true })
    const box = await row.boundingBox()
    expect(box.y + box.height / 2).toBeGreaterThan(rest.y)
    expect(box.y + box.height / 2).toBeLessThan(rest.y + rest.height)
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' })
    await expect(header).toHaveCSS('color', 'rgb(255, 255, 255)')
    expect(await header.boundingBox()).toEqual(rest)
    const client = await page.context().newCDPSession(page)
    await client.send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-reduced-transparency', value: 'reduce' },
        { name: 'prefers-color-scheme', value: 'light' },
      ],
    })
    await expect(header).toHaveCSS('backdrop-filter', 'none')
    await expect(header).toHaveCSS('background-color', 'rgb(242, 242, 247)')
    await field.focus()
    await expect(field).toBeFocused()
    expect((await field.boundingBox()).y).toBeGreaterThanOrEqual(rest.y + rest.height)
    await body.evaluate((node) => {
      node.scrollTop = 0
    })
    await expect(header).not.toHaveAttribute('data-edge')
  })
}

function webglStrip(page, frames) {
  return page.evaluate(
    ({ vertex, fragment, source, frames }) => {
      const canvas = document.createElement('canvas')
      canvas.width = 160
      canvas.height = 176
      const gl = canvas.getContext('webgl2')
      const program = gl.createProgram()
      for (const [type, code] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, fragment],
      ]) {
        const shader = gl.createShader(type)
        gl.shaderSource(shader, code)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
        gl.attachShader(program, shader)
      }
      gl.linkProgram(program)
      gl.useProgram(program)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        192,
        192,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array(source),
      )
      gl.generateMipmap(gl.TEXTURE_2D)
      return frames.map((values) => {
        const [width, height] = values.extent
        gl.viewport(0, 0, width, height)
        for (const [key, value] of Object.entries({ ...values, sceneSize: values.span })) {
          const location = gl.getUniformLocation(program, key)
          if (typeof value === 'number') gl.uniform1f(location, value)
          else if (key === 'cells') gl.uniform4fv(location, value)
          else if (key === 'heat' || key === 'radii') gl.uniform1fv(location, value)
          else gl.uniform2fv(location, value)
        }
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        const pixels = new Uint8Array(height * 4)
        gl.readPixels(80, 0, 1, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        // WebGL reads the bottom row first.
        new Uint32Array(pixels.buffer).reverse()
        return Array.from(pixels)
      })
    },
    {
      vertex,
      fragment,
      source: Array.from(bands()),
      frames,
    },
  )
}

test('WebGL removes repeated detail and preserves color and position during a pull', async ({
  page,
}) => {
  checkTransmission(await webglStrip(page, transmissionFrames()))
})

test('WebGL lights the joined edges of cards with independent corner radii', async ({ page }) => {
  checkContact(await webglStrip(page, contactFrames()))
})

test('quick taps draw a pulse and held buttons follow the pointer until cancellation', async ({
  page,
}) => {
  await page.goto('/docs/button')
  const face = page.getByRole('button', { name: 'Favorite', exact: true })
  const pulse = await face.evaluate(async (node) => {
    const point = { bubbles: true, isPrimary: true, pointerType: 'touch', pointerId: 13, button: 0 }
    node.dispatchEvent(new PointerEvent('pointerdown', point))
    node.dispatchEvent(new PointerEvent('pointerup', point))
    await new Promise(requestAnimationFrame)
    return parseFloat(node.style.scale)
  })
  expect(pulse).toBeGreaterThan(1)
  await expect(face).toHaveCSS('scale', 'none')
  const b = await face.boundingBox()
  await page.mouse.move(b.x + 40, b.y + 24)
  await page.mouse.down()
  await page.mouse.move(b.x + 94, b.y + 24, { steps: 5 })
  await expect.poll(() => face.evaluate((n) => parseFloat(n.style.translate))).toBeGreaterThan(4)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(face).toHaveCSS('scale', 'none')
  await page.mouse.up()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await face.press('Space')
  await frame(page)
  await expect(face).toHaveCSS('scale', 'none')
})

test('drag commits the switch once, cancellation restores it and Space still works', async ({
  page,
}) => {
  await page.goto('/docs/switch')
  const control = page.getByRole('switch', { name: 'Notifications' })
  const { x, y, width, height } = await control.boundingBox()
  const drag = async (reverse = false) => {
    await page.mouse.move(x + width * (reverse ? 0.25 : 0.75), y + height / 2)
    await page.mouse.down()
    await page.mouse.move(x + width * (reverse ? 0.75 : 0.25), y + height / 2, { steps: 5 })
  }
  await drag()
  await page.mouse.up()
  await expect(control).toHaveAttribute('aria-checked', 'false')
  await drag(true)
  await page.mouse.move(x + width * 0.75, y - 36)
  await page.mouse.up()
  await expect(control).toHaveAttribute('aria-checked', 'false')
  await control.press('Space')
  await expect(control).toHaveAttribute('aria-checked', 'true')
})

test('keyboard selection, checkbox and card share accessible activation', async ({ page }) => {
  await page.goto('/docs/segmented-control')
  const row = page.getByRole('group', { name: 'Period' })
  const choices = row.getByRole('button')
  await choices.nth(1).press('End')
  await expect(choices.last()).toBeFocused()
  await expect(choices.last()).toHaveAttribute('aria-pressed', 'true')
  await row.evaluate((el) => (el.dir = 'rtl'))
  await page.keyboard.press('ArrowLeft')
  await expect(choices.first()).toBeFocused()
  await page.goto('/docs/checkbox')
  const box = page.getByRole('checkbox', { name: 'Keep offline' })
  await box.press('Space')
  await expect(box).toBeChecked()
  await box.click()
  await expect(box).not.toBeChecked()
  await page.goto('/docs/card')
  const card = page.getByRole('button', { name: 'Clear glass' })
  await card.press('Space')
  await expect(card).toHaveAttribute('aria-pressed', 'true')
  await card.press('Enter')
  await expect(card).toHaveAttribute('aria-pressed', 'false')
})

test('centered dialog restores its trigger after early dismissal', async ({ page }) => {
  await page.goto('/docs/dialog')
  const trigger = page.getByRole('button', { name: 'Quick view' })
  await trigger.click()
  const panel = page.getByRole('dialog', { name: 'Quick view' })
  await expect(panel).toBeAttached()
  await expect(panel).toHaveCSS('--pg-dx', '0px')
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await trigger.press('Enter')
  await panel.getByRole('button', { name: 'Done' }).click()
  await expect(trigger).toBeFocused()
})

test('the menu widens before the last row appears and closes from its current shape', async ({
  page,
}) => {
  await page.setViewportSize({ width: 402, height: 874 })
  await page.goto('/docs/menu')
  const trigger = page.getByRole('button', { name: 'Sort by Date' })
  await trigger.focus()
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 2000))
  const origin = await trigger.boundingBox()
  await trigger.press('Enter')
  const menu = page.locator('.pg-panel-menu')
  await page.clock.runFor(64)
  const read = () =>
    menu.evaluate((el) => {
      const css = getComputedStyle(el)
      return {
        width: el.getBoundingClientRect().width,
        x: Number(css.getPropertyValue('--pg-width-left')),
        y: Number(css.getPropertyValue('--pg-height-left')),
        rows: Array.from(el.querySelectorAll('[role=menu] button'), (b) =>
          Number(getComputedStyle(b).opacity),
        ),
      }
    })
  const partial = await read()
  const growing = await menu.boundingBox()
  expect(growing.y + growing.height).toBeCloseTo(origin.y + origin.height, 0)
  expect(partial.x).toBeLessThan(partial.y)
  expect(partial.rows[0]).toBeGreaterThan(partial.rows[2])
  await page.keyboard.press('Escape')
  expect((await read()).width).toBeCloseTo(partial.width, 1)
  await page.clock.runFor(500)
  await expect(trigger).toBeFocused()
  await trigger.press('Enter')
  await page.clock.runFor(650)
  expect((await read()).rows).toEqual([1, 1, 1])
})

test('resizing an RTL tab row moves the lens into the new bounds on the first paint', async ({
  page,
}) => {
  await page.goto('/docs/tab-bar')
  const row = page.getByRole('group', { name: 'Destinations' })
  await expect(row.locator('.pg-marker')).toBeVisible()
  const offset = await row.evaluate(async (row) => {
    const buttons = row.querySelectorAll('button')
    const lens = row.querySelector('.pg-marker')
    const tick = () => new Promise((resolve) => requestAnimationFrame(resolve))
    row.dir = 'rtl'
    row.style.width = '600px'
    row.style.maxWidth = 'none'
    buttons[2].click()
    await tick()
    await tick()
    buttons[0].click()
    row.style.width = '360px'
    await tick()
    await tick()
    return Math.abs(lens.getBoundingClientRect().right - buttons[0].getBoundingClientRect().right)
  })
  expect(offset).toBeLessThan(2)
})
