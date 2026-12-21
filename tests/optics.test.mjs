import './android-optics.mjs'
import { at, advance } from '../packages/native/dist/lens.js'
import {
  bands,
  transmissionFrames,
  checkTransmission,
  contactFrames,
  checkContact,
} from './transmission.mjs'
import { prepareLevels } from '../packages/native/dist/pyramid.js'

import { test } from 'node:test'
import assert from 'node:assert/strict'
import CanvasKitInit from 'canvaskit-wasm'
import {
  cover,
  panelFrame,
  panelMotion,
  sampleTrack,
  contactPose,
  formMetrics,
  sheetMetrics,
  sheetGeometry,
  sheetLift,
  sheetTarget,
  defaults,
  materialOptics,
  optics,
  range,
  sksl,
  prefilteredSksl,
  spring,
  leadingEdge,
  trailingEdge,
  liquidShape,
  uniforms,
} from '@prism-glass/core'

test('cover crops the long edge and preserves aspect ratio', () => {
  assert.deepEqual(cover({ width: 200, height: 100 }, { width: 100, height: 100 }), {
    x: -50,
    y: 0,
    width: 200,
    height: 100,
  })
  assert.deepEqual(cover({ width: 100, height: 200 }, { width: 200, height: 100 }), {
    x: 0,
    y: -150,
    width: 200,
    height: 400,
  })
})
test('invalid optical inputs do not reach the GPU', () => {
  assert.deepEqual(optics({ refraction: 1.9, blur: 99, dispersion: -5, specular: NaN }), {
    depth: defaults.depth,
    magnification: defaults.magnification,
    refraction: 1,
    dispersion: 0,
    blur: 32,
    specular: 0,
    adaptive: true,
  })
  assert.deepEqual(optics(), defaults)
  const u = uniforms(
    { width: 90, height: 30, x: 10, y: 15 },
    { x: -5, y: 0, width: 200, height: 200 },
    200,
    defaults,
    [0, 0],
  )
  assert.equal(u.corner, 15)
  assert.deepEqual(u.origin, [15, 15])
})
test('spring overshoots, settles and tolerates a stalled frame', () => {
  for (const rate of [30, 60, 120]) {
    let s = { position: 0, velocity: 0 },
      max = 0
    for (let i = 0; i < rate * 2; i++) {
      s = spring(s, 1, i === 3 ? 1 : 1 / rate)
      max = Math.max(max, s.position)
    }
    assert.deepEqual(s, { position: 1, velocity: 0 })
    assert.ok(max > 1 && max < 1.15)
  }
})

test('Skia rasterizes curved rays, split channels, light falloff and adaptive contrast', async () => {
  const k = await CanvasKitInit()
  const effect = k.RuntimeEffect.Make(sksl, (msg) => assert.fail(msg))
  const width = 160,
    height = 96
  const info = {
    width,
    height,
    colorType: k.ColorType.RGBA_8888,
    alphaType: k.AlphaType.Opaque,
    colorSpace: k.ColorSpace.SRGB,
  }
  const bytes = new Uint8Array(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    bytes.fill((i % width) % 12 < 6 ? 235 : 21, i * 4, i * 4 + 3)
    bytes[i * 4 + 3] = 255
  }
  const img = k.MakeImage(info, bytes, width * 4)
  const child = img.makeShaderOptions(
    k.TileMode.Clamp,
    k.TileMode.Clamp,
    k.FilterMode.Linear,
    k.MipmapMode.None,
  )
  const surface = k.MakeSurface(width, height),
    paint = new k.Paint()
  const box = { x: 0, y: 0, width, height }
  function draw(config, light = [4, 5]) {
    const u = uniforms(
      box,
      box,
      30,
      optics({ blur: 0, adaptive: false, specular: 0, dispersion: 0, refraction: 0, ...config }),
      light,
    )
    const shader = effect.makeShaderWithChildren(Object.values(u).flat(), [child])
    paint.setShader(shader)
    surface.getCanvas().drawPaint(paint)
    surface.flush()
    const pixels = surface.getCanvas().readPixels(0, 0, info)
    shader.delete()
    return (x, y, c = 0) => pixels[(x + y * width) * 4 + c]
  }
  const base = draw({}),
    bent = draw({ refraction: 1 }),
    split = draw({ dispersion: 1 }),
    dim = draw({ adaptive: true })
  const top = draw({ specular: 1 }),
    bottom = draw({ specular: 1 }, [159, 95])
  const xs = Array.from({ length: 20 }, (_, i) => i)
  assert.ok(xs.some((x) => Math.abs(base(x, 45) - bent(x, 45)) > 100))
  assert.equal(base(80, 48), bent(80, 48))
  assert.ok(xs.some((x) => Math.abs(split(x, 45) - split(x, 45, 2)) > 100))
  assert.ok(dim(73, 48) < base(73, 48) - 50)
  assert.ok(top(7, 22) > bottom(7, 22) + 5)
  const blurred = draw({ blur: 10 })
  assert.ok(blurred(80, 48) > base(80, 48) + 30)
  for (const obj of [paint, surface, child, img, effect]) obj.delete()
})
test('view rotation and optical strength stay independent', () => {
  const box = { width: 200, height: 200, x: 100, y: 100 }
  const params = uniforms(box, box, 45, optics({ depth: 3, magnification: -1 }), [10, 20], Math.PI / 2)
  assert.ok(Math.abs(params.axis[0]) < 1e-8)
  assert.equal(params.axis[1], 1)
  assert.equal(params.depth, 1)
  assert.equal(params.zoom, 0)
})

test('Skia preserves a sharp horizon, folds it inside both ends and masks the contour', async () => {
  const k = await CanvasKitInit()
  const effect = k.RuntimeEffect.Make(sksl, (msg) => assert.fail(msg))
  const width = 340,
    height = 200,
    horizon = 106
  const info = {
    width,
    height,
    colorType: k.ColorType.RGBA_8888,
    alphaType: k.AlphaType.Premul,
    colorSpace: k.ColorSpace.SRGB,
  }
  const bytes = new Uint8Array(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    bytes.fill(i < width * horizon ? 196 : 40, i * 4, i * 4 + 3)
    bytes[i * 4 + 3] = 255
  }
  const image = k.MakeImage(info, bytes, width * 4)
  const child = image.makeShaderOptions(
    k.TileMode.Clamp,
    k.TileMode.Clamp,
    k.FilterMode.Linear,
    k.MipmapMode.None,
  )
  const surface = k.MakeSurface(width, height),
    paint = new k.Paint()
  const box = { width, height, x: 0, y: 0 }
  const draw = (refraction, contact = 0) => {
    const u = uniforms(
      box,
      box,
      100,
      optics({
        refraction,
        depth: 0.88,
        adaptive: false,
        specular: 0,
        dispersion: 0,
        blur: 0,
        magnification: 0,
      }),
      [80, 70],
      0,
      contact,
    )
    const shader = effect.makeShaderWithChildren(Object.values(u).flat(), [child])
    paint.setShader(shader)
    surface.getCanvas().clear(k.TRANSPARENT)
    surface.getCanvas().drawPaint(paint)
    surface.flush()
    const result = surface.getCanvas().readPixels(0, 0, info)
    shader.delete()
    return (x, y, c = 0) => result[(y * width + x) * 4 + c]
  }
  const flat = draw(0),
    lens = draw(0.92),
    held = draw(0.92, 1)
  assert.equal(lens(2, 2, 3), 0)
  assert.equal(lens(170, 100, 3), 255)
  for (const x of [6, 333]) {
    assert.ok(flat(x, 110) < 50)
    assert.ok(lens(x, 110) > 145, 'sky bends below the horizon')
    assert.ok(lens(x, 110, 3) === 255)
  }
  assert.ok(lens(170, 105) > 180 && lens(170, 106) < 55)
  assert.ok(lens(170, 0) < 80 && lens(170, 199) > 140, 'opposing rims sample across the axis')
  assert.ok(
    Array.from({ length: 32 }, (_, i) => Math.abs(lens(i, 114) - held(i, 114))).some(
      (delta) => delta > 60,
    ),
  )
  for (const obj of [paint, surface, child, image, effect]) obj.delete()
})

test('steppers and slider gestures use the same bounds and fractional steps', () => {
  const model = range(-0.1, { min: -0.3, max: 0.3, step: 0.1 })
  assert.equal(model.previous, -0.2)
  assert.equal(model.next, 0)
  assert.equal(model.fromFraction(-1), -0.3)
  assert.equal(model.fromFraction(0.5), 0)
  assert.equal(model.fromFraction(2), 0.3)
  assert.equal(range(20, { min: 3, max: 3 }).fraction, 0)
  assert.equal(range(3, { min: 3, max: 3 }).next, 3)
  assert.equal(range(10, { step: 0 }).next, 11)
})
test('clear glass keeps scene refraction and accepts local overrides', () => {
  const scene = optics({ refraction: 0.45 })
  assert.deepEqual(materialOptics(scene, 'regular'), scene)
  assert.deepEqual(materialOptics(scene, 'clear'), { ...scene, blur: 1.5, adaptive: false })
  assert.deepEqual(materialOptics(scene, 'clear', { blur: 0, adaptive: true }), { ...scene, blur: 0 })
})

test('liquid outlines stretch, reverse and form one capsule at rest across frame rates', async () => {
  const k = await CanvasKitInit()
  for (const rate of [30, 60, 120]) {
    let head = { position: 0, velocity: 0 }
    let tail = head
    for (let i = 0; i < rate * 3; i++) {
      const target = i < rate / 5 ? 200 : 0
      head = spring(head, target, 1 / rate, leadingEdge.stiffness, leadingEdge.damping)
      tail = spring(tail, target, 1 / rate, trailingEdge.stiffness, trailingEdge.damping)
      const shape = liquidShape(head.position, tail.position, 82, 44)
      assert.ok(shape.length >= 82 && shape.length < 220)
      if (i === rate / 10 - 1) {
        assert.ok(head.position > 60 && head.position < 130)
        assert.ok(shape.tension > 0.5)
      }
      const path = k.Path.MakeFromSVGString(shape.path)
      assert.ok(path.contains(shape.length / 2, 22))
      assert.equal(path.contains(shape.length / 2, -1), false)
      path.delete()
    }
    assert.deepEqual(liquidShape(head.position, tail.position, 82, 44), liquidShape(0, 0, 82, 44))
  }
})

test('held selection lifts in place and pulls near labels from both sides', async () => {
  const { itemAttraction, scrubTarget } = await import('@prism-glass/core')
  for (const [width, height] of [
    [5, 5],
    [90, 44],
    [128, 54],
  ]) {
    const lifted = liquidShape(100, 100, width, height, 1)
    assert.equal(lifted.left + lifted.length / 2, 100)
    assert.ok(lifted.length > width && lifted.length <= width + 4)
    assert.ok(lifted.scaleY > 1 && height * lifted.scaleY <= height + 4)
    assert.equal(lifted.energy, 1)
    assert.deepEqual(liquidShape(100, 100, width, height, 1.04), lifted)
    assert.equal(liquidShape(100, 100, width, height, -0.02).energy, 0)
  }
  const left = itemAttraction(-80, 80, 1, false)
  const right = itemAttraction(80, 80, 1, false)
  assert.ok(left.x > 0 && left.x < 4)
  assert.equal(right.x, -left.x)
  assert.ok(left.y < 0 && right.y === left.y)
  assert.ok(itemAttraction(0, 80, 1, true).y < left.y)
  assert.ok(itemAttraction(160, 80, 1, false).x === 0)
  for (const [first, last] of [
    [50, 250],
    [250, 50],
  ]) {
    const target = (x) => scrubTarget(x, 150, 100, first, last)
    assert.equal(target(0), 50)
    assert.equal(target(300), 250)
    assert.equal(target(100), 100)
    assert.equal(target(150), 150)
    assert.equal(target(200), 200)
    assert.ok(target(130) > 130 && target(170) < 170)
    for (let x = 101; x <= 200; x++) assert.ok(target(x) > target(x - 1))
  }
})

test('panels stay inside the viewport and return to the source rect', () => {
  const view = { x: 12, y: 42, width: 350, height: 510 }
  const size = { width: 240, height: 180 }
  for (const kind of ['menu', 'popover', 'alert', 'actions', 'sheet', 'dialog']) {
    for (const x of [12, 152, 302])
      for (const y of [42, 220, 508]) {
        const source = { x, y, width: 60, height: 44 }
        const frame = panelFrame(kind, view, size, source)
        assert.ok(frame.x >= 12 && frame.y >= 42 && frame.x + 240 <= 362 && frame.y + 180 <= 552)
        assert.equal(frame.x + 120 + frame.dx, x + 30)
        assert.equal(frame.y + 90 + frame.dy, y + 22)
        if (kind === 'popover' || kind === 'actions') {
          if (y === 42) assert.equal(frame.pointer, 'top')
          if (y === 508) assert.equal(frame.pointer, 'bottom')
        }
        if (kind === 'menu') assert.equal(frame.pointer, undefined)
      }
  }
  assert.equal(panelFrame('actions', view, size).y, 372)
})

test('button response mirrors the drag and stops beyond its radius', async () => {
  const { buttonResponse } = await import('@prism-glass/core')
  const source = { x: 0, y: 0, width: 80, height: 44 }
  const pull = { source, dx: 60, dy: 0, pressed: true }
  const right = buttonResponse({ ...source, x: 92 }, pull)
  const left = buttonResponse({ ...source, x: -92 }, { ...pull, dx: -60 })
  assert.equal(right.x, -left.x)
  assert.ok(right.x > 10 && right.light > 0)
  assert.ok(buttonResponse(source, pull).sx > buttonResponse(source, pull).sy)
  assert.equal(buttonResponse({ ...source, x: 250 }, pull).x, 0)
  assert.deepEqual(buttonResponse(source, null), { x: 0, y: 0, sx: 1, sy: 1, light: 0 })
})

test('glass attraction follows facing edges in a row or column and releases at a distance', async () => {
  const { buttonResponse, groupUniforms } = await import('@prism-glass/core')
  const source = { x: 0, y: 0, width: 132, height: 112 }
  const card = { ...source, x: 140 }
  const button = { x: 44, y: 120, width: 44, height: 44 }
  const move = (item, dx = 0, dy = 0) => buttonResponse(item, { source, dx, dy, pressed: true }, true)
  assert.ok(move(card).x < -1 && move(card).sx > 1)
  assert.ok(move(button).y < -1 && move(button).sy > 1)
  assert.equal(move(card).x, move(button).y)
  assert.ok(move(card, 80).x > 0 && move(button, 0, 80).y > 0)
  assert.equal(move(card, -100).light, 0)
  assert.equal(move({ ...button, y: 300 }).light, 0)
  assert.ok((move(source).sx - 1) * source.width < 6)
  const { radii } = groupUniforms([
    { ...card, light: 1, radius: 24 },
    { ...button, light: 0 },
  ])
  assert.deepEqual(radii, [24, 999, 0, 0, 0, 0, 0, 0])
})

test('Skia joins only the pressed pair and preserves a clear gap at rest', async () => {
  const { groupUniforms, groupSksl } = await import('@prism-glass/core')
  const k = await CanvasKitInit()
  const effect = k.RuntimeEffect.Make(groupSksl, (msg) => assert.fail(msg))
  const width = 216,
    height = 80
  const info = {
    width,
    height,
    colorType: k.ColorType.RGBA_8888,
    alphaType: k.AlphaType.Premul,
    colorSpace: k.ColorSpace.SRGB,
  }
  const image = k.MakeImage(info, new Uint8Array(width * height * 4).fill(180), width * 4)
  const child = image.makeShaderOptions(
    k.TileMode.Clamp,
    k.TileMode.Clamp,
    k.FilterMode.Linear,
    k.MipmapMode.None,
  )
  const surface = k.MakeSurface(width, height),
    paint = new k.Paint()
  const box = { width, height, x: 0, y: 0 }
  const draw = (light, gap = 6) => {
    const faces = [
      { x: 4, y: 10, width: 74, height: 60, light },
      { x: 78 + gap, y: 15, width: 57, height: 50, light: 0.25 },
      { x: 145 + gap, y: 15, width: 60, height: 50, light: 0.1 },
    ]
    const u = { ...uniforms(box, box, 999, defaults, [40, 40]), ...groupUniforms(faces) }
    const shader = effect.makeShaderWithChildren(Object.values(u).flat(), [child])
    paint.setShader(shader)
    surface.getCanvas().clear(k.TRANSPARENT)
    surface.getCanvas().drawPaint(paint)
    surface.flush()
    const bytes = surface.getCanvas().readPixels(0, 0, info)
    shader.delete()
    return (x, y) => bytes[(y * width + x) * 4 + 3]
  }
  assert.equal(draw(0)(81, 40), 0)
  assert.equal(draw(0.32)(81, 40), 0)
  assert.equal(draw(1, 14)(85, 40), 0)
  const held = draw(1)
  for (let x = 40; x <= 110; x++) assert.equal(held(x, 40), 255)
  assert.equal(held(81, 24), 0)
  assert.equal(held(146, 40), 0)
  for (const obj of [paint, surface, child, image, effect]) obj.delete()
})

test('sheet geometry tracks the finger and flicks cannot skip medium', () => {
  const metrics = sheetMetrics(402, 874, 63)
  const medium = sheetGeometry(metrics, 0),
    held = sheetGeometry(metrics, 262),
    large = sheetGeometry(metrics, metrics.travel)
  assert.equal(medium.width, 386)
  assert.equal(large.width, 402)
  assert.equal(large.height, 811)
  assert.equal(held.height + held.bottom - medium.height - medium.bottom, 262)
  assert.equal(sheetTarget(262, 0, metrics), 1)
  assert.equal(sheetTarget(262, -1000, metrics), 0)
  assert.equal(sheetTarget(65, 1100, metrics), 1)
  assert.equal(sheetTarget(-100, 0, metrics), -1)
  assert.equal(sheetTarget(-45, 0, metrics), 0)
  assert.equal(sheetTarget(1, -5000, metrics), 0)
})

test('form tracks a pull without a medium stop and centers on wide screens', () => {
  const phone = formMetrics(402, 874, 63)
  assert.equal(sheetLift(phone, 0, 170, true), -160)
  assert.equal(sheetLift(phone, 0, 170, false), -170)
  assert.equal(sheetLift(phone, -60, 170, true), -230)
  assert.deepEqual(sheetGeometry(phone, -170), { width: 402, height: 811, bottom: -170, opacity: 1 })
  assert.equal(sheetTarget(-170, 0, phone), 0)
  assert.equal(sheetTarget(-580, 0, phone), -1)
  assert.equal(sheetTarget(-170, -950, phone), -1)
  assert.equal(sheetTarget(-310, 950, phone), 0)
  assert.deepEqual(sheetGeometry(formMetrics(1280, 800, 12), 0), {
    width: 540,
    height: 620,
    bottom: 90,
    opacity: 1,
  })
})

test('Skia preserves scene detail during a pull and lights the joined edges of cards', async () => {
  const k = await CanvasKitInit()
  // Run the native reduction steps with CanvasKit's object lifetime API.
  const owned = (value) => {
    value.dispose = () => value.delete()
    return value
  }
  const Skia = {
    Surface: {
      Make(w, h) {
        const surface = owned(k.MakeSurface(w, h))
        const snapshot = surface.makeImageSnapshot.bind(surface)
        surface.makeImageSnapshot = () => owned(snapshot())
        return surface
      },
    },
    XYWHRect: k.XYWHRect,
    Paint: () => owned(new k.Paint()),
    ImageFilter: { MakeBlur: (x, y, m) => owned(k.ImageFilter.MakeBlur(x, y, m, null)) },
  }
  const info = {
    width: 192,
    height: 192,
    colorType: k.ColorType.RGBA_8888,
    alphaType: k.AlphaType.Premul,
    colorSpace: k.ColorSpace.SRGB,
  }
  const image = k.MakeImage(info, bands(), 192 * 4)
  const levels = prepareLevels(image, { ...k, Skia })
  assert.deepEqual(
    levels.map((img) => img.width()),
    [48, 24, 12],
  )
  const children = [image, ...levels].map((img) =>
    img.makeShaderOptions(
      k.TileMode.Clamp,
      k.TileMode.Clamp,
      k.FilterMode.Linear,
      k.MipmapMode.None,
      k.Matrix.scaled(192 / img.width(), 192 / img.height()),
    ),
  )
  const surface = k.MakeSurface(160, 176)
  // The assertions read one strip. Avoid shading the entire surface on the CPU.
  surface.getCanvas().clipRect(k.XYWHRect(80, 0, 1, 176), k.ClipOp.Intersect, false)
  const paint = new k.Paint()
  const single = k.RuntimeEffect.Make(sksl, assert.fail)
  const filtered = k.RuntimeEffect.Make(prefilteredSksl(false), assert.fail)
  const group = k.RuntimeEffect.Make(prefilteredSksl(true), assert.fail)
  function draw(values) {
    const u = Object.values(values).flat()
    const effect = values.cells ? group : values.haze > 1.5 ? filtered : single
    const shader =
      effect === single
        ? single.makeShaderWithChildren(u, [children[0]])
        : effect.makeShaderWithChildren([0.25, ...u], children)
    paint.setShader(shader)
    surface.getCanvas().clear(k.TRANSPARENT)
    surface.getCanvas().drawPaint(paint)
    const result = surface.getCanvas().readPixels(80, 0, { ...info, width: 1, height: 176 })
    shader.delete()
    return result
  }
  try {
    checkTransmission(transmissionFrames().map(draw))
    checkContact(contactFrames().map(draw))
  } finally {
    for (const obj of [paint, surface, group, filtered, single, ...children, ...levels, image])
      obj.delete()
  }
})

test('native image reduction caps dimensions and releases partial results on failure', () => {
  const allocations = [],
    released = []
  const image = (w, h) => ({ width: () => w, height: () => h, dispose: () => released.push(w) })
  const Skia = {
    Surface: {
      Make(w, h) {
        allocations.push([w, h])
        if (allocations.length === 3) return null
        return {
          getCanvas: () => ({ drawImageRectOptions() {} }),
          makeImageSnapshot: () => image(w, h),
          dispose: () => released.push('surface'),
        }
      },
    },
    Paint: () => ({ setImageFilter() {}, dispose: () => released.push('paint') }),
    XYWHRect() {},
    ImageFilter: { MakeBlur: () => ({ dispose: () => released.push('filter') }) },
  }
  const api = { Skia, FilterMode: {}, MipmapMode: {}, TileMode: {} }
  assert.equal(prepareLevels(image(20, 20), api), null)
  assert.equal(prepareLevels(image(8192, 4096), api), null)
  assert.deepEqual(allocations, [
    [1024, 512],
    [512, 256],
    [256, 128],
  ])
  assert.deepEqual(released, ['paint', 'surface', 'filter', 'paint', 'surface', 512, 1024])
})

test('panel tracks preserve their endpoints and shape through a reversal', () => {
  for (const kind of ['menu', 'popover', 'actions', 'dialog', 'alert', 'sheet']) {
    const enter = panelMotion(kind, true, true),
      exit = panelMotion(kind, true, false)
    for (const axis of ['travelX', 'travelY', 'width', 'height', 'reveal']) {
      assert.equal(sampleTrack(0, enter.input, enter[axis]), 0)
      assert.equal(sampleTrack(1, enter.input, enter[axis]), 1)
      assert.deepEqual(enter[axis], exit[axis])
    }
    assert.ok(exit.stiffness > enter.stiffness)
    if (enter.popup) assert.ok(enter.width[1] > enter.height[1])
  }
  assert.ok(!panelMotion('actions', false, true).popup)
  const pose = contactPose(60, 2000, -2000, true)
  assert.ok(pose.x <= 11 && pose.y >= -7)
  assert.ok(contactPose(100, 0, 0, true, true).sx < 1)
})

test('Expo lens stretches, changes direction, and settles at the measured size', () => {
  let frame = at(40, 70)
  for (let i = 0; i < 10; i++) frame = advance(frame, 330, 92, true, false, 1 / 60).frame
  const moving = liquidShape(
    frame.head.position,
    frame.tail.position,
    frame.size.position,
    54,
    frame.pressure.position,
  )
  assert.ok(moving.length > frame.size.position + 30)
  assert.ok(moving.scaleY > 1)
  assert.ok(frame.head.position > frame.tail.position)
  frame = advance(frame, 30, 60, true, true, 1 / 60).frame
  assert.ok(frame.head.velocity < 0)
  assert.deepEqual(advance(frame, 30, 60, false, false, 1), { frame: at(30, 60), moving: false })
  for (let i = 0; i < 120; i++) {
    const step = advance(frame, 30, 60, false, false, 1 / 60)
    frame = step.frame
    if (!step.moving) break
  }
  assert.deepEqual(frame, at(30, 60))
})

test('a passive text lens follows RTL words, reverses and resizes without pressure', () => {
  let frame = at(260, 104)
  for (let i = 0; i < 5; i++) frame = advance(frame, 175, 44, false, true, 1 / 60).frame
  const lens = liquidShape(frame.head.position, frame.tail.position, frame.size.position, 46)
  assert.ok(frame.head.position < frame.tail.position)
  assert.ok(lens.tension > 0.35)
  assert.equal(lens.scaleY, 1)
  assert.ok(frame.size.position < 104 && frame.size.position > 44)
  for (let i = 0; i < 60; i++) frame = advance(frame, 241, 80, false, true, 1 / 60).frame
  assert.deepEqual(frame, at(241, 80))
})

test('liquid paths agree across refresh rates, dropped frames and a mid-flight reversal', () => {
  function run(steps) {
    let frame = at(42, 84)
    const trace = []
    for (const [center, width, held, drag] of [
      [338, 42, true, false],
      [80, 120, true, true],
      [132, 64, false, false],
    ]) {
      for (const dt of steps) {
        frame = advance(frame, center, width, held, drag, dt).frame
        const shape = liquidShape(frame.head.position, frame.tail.position, frame.size.position, 44)
        assert.ok(shape.length <= frame.size.position + 4 + 44 * 1.65)
        assert.ok(!/NaN|Infinity/.test(shape.path))
      }
      trace.push(...Object.values(frame).flatMap(({ position, velocity }) => [position, velocity]))
    }
    return trace
  }
  const reference = run([0.1])
  for (const steps of [6, 9, 12]
    .map((n) => Array(n).fill(0.1 / n))
    .concat([[0.016, 0.031, 0.004, 0.049]])) {
    run(steps).forEach((value, i) => assert.ok(Math.abs(value - reference[i]) < 1e-8))
  }
})

test('short and long taps approach without overshoot and text catches up within a word', () => {
  for (const distance of [12, -75, 296, -380]) {
    let frame = at(0, 88)
    for (let i = 0; i < 60; i++) {
      const next = advance(frame, distance, 48, false, false, 1 / 60).frame
      assert.ok(Math.abs(next.head.position) >= Math.abs(frame.head.position))
      assert.ok(Math.abs(next.head.position) <= Math.abs(distance))
      frame = next
    }
    assert.deepEqual(frame, at(distance, 48))
  }
  const word = advance(at(200, 104), 115, 44, false, true, 0.24).frame
  assert.ok(Math.abs(word.tail.position - 115) < 1)
  assert.ok(Math.abs(word.size.position - 44) < 0.05)
})
