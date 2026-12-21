import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import CanvasKitInit from 'canvaskit-wasm'

test('Android glass refracts a stripe near the rim and preserves the center', async () => {
  const file = 'packages/native/android/src/main/java/app/osmans/prism/PrismRefractionModule.kt'
  const source = readFileSync(file, 'utf8').match(/const val AGSL = """([^]*?)"""/)?.[1]
  assert.ok(source)
  const k = await CanvasKitInit()
  const effect = k.RuntimeEffect.Make(source, (message) => assert.fail(message))
  const width = 180
  const height = 64
  const info = {
    width,
    height,
    colorType: k.ColorType.RGBA_8888,
    alphaType: k.AlphaType.Opaque,
    colorSpace: k.ColorSpace.SRGB,
  }
  const bytes = new Uint8Array(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    const x = i % width
    const gray = x >= 14 && x < 42 ? 232 : 40
    bytes.set([gray, gray, gray, 255], i * 4)
  }
  const image = k.MakeImage(info, bytes, width * 4)
  const child = image.makeShaderOptions(
    k.TileMode.Clamp,
    k.TileMode.Clamp,
    k.FilterMode.Linear,
    k.MipmapMode.None,
  )
  const shader = effect.makeShaderWithChildren([width, height, 32, 1], [child])
  const surface = k.MakeSurface(width, height)
  const paint = new k.Paint()
  try {
    paint.setShader(shader)
    surface.getCanvas().drawPaint(paint)
    surface.flush()
    const pixels = surface.getCanvas().readPixels(0, 0, info)
    const at = (x, y, channel = 0) => pixels[4 * (y * width + x) + channel]
    assert.ok(at(2, 32) > 180, 'the left rim samples the bright stripe')
    assert.ok(at(6, 32, 2) > at(6, 32) + 35, 'the channels separate at the stripe boundary')
    assert.ok(at(10, 9) > at(10, 32) + 120, 'the arc bends diagonally')
    assert.ok(at(90, 2) > at(90, 61), 'the upper rim receives more light')
    assert.equal(at(90, 32), 40)
    assert.equal(at(32, 32), 232)
  } finally {
    for (const object of [paint, surface, shader, child, image, effect]) object.delete()
  }
})
