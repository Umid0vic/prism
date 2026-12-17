import assert from 'node:assert/strict'
import { groupUniforms, optics, uniforms } from '@prism-glass/core'

// The green bands repeat every eight pixels. The two other channels
// mark a fixed horizon. A neutral wash cannot satisfy both checks.
export function bands() {
  const rgba = new Uint8Array(192 * 192 * 4)
  for (let y = 0; y < 192; y++) {
    for (let x = 0; x < 192; x++) {
      rgba.set([y < 96 ? 200 : 48, y % 8 < 4 ? 224 : 32, y < 96 ? 48 : 200, 255], 4 * (192 * y + x))
    }
  }
  return rgba
}
export function transmissionFrames() {
  const scene = { x: 0, y: 0, width: 192, height: 192 }
  const frame = (blur, top = 16) =>
    uniforms(
      { x: 16, y: top, width: 160, height: 176 - top },
      scene,
      30,
      optics({ blur, adaptive: false, refraction: 0, specular: 0, dispersion: 0 }),
      [0, 0],
    )
  return [frame(0), frame(1.5), frame(20), frame(20, 0)]
}

export function checkTransmission([clear, low, soft, pull]) {
  const contrast = (pixels) => {
    const strip = Array.from({ length: 64 }, (_, i) => pixels[4 * (42 + i) + 1])
    return Math.max(...strip) - Math.min(...strip)
  }
  assert.ok(contrast(clear) > 180)
  assert.ok(contrast(low) > 110)
  assert.ok(contrast(soft) < 12)
  const rgb = (pixels, y) => Array.from(pixels.slice(4 * y, 4 * y + 3))
  for (const [y, color] of [
    [40, [200, 128, 48]],
    [120, [48, 128, 200]],
  ]) {
    assert.ok(rgb(soft, y).every((c, i) => Math.abs(c - color[i]) <= 6))
  }
  // With zoom and refraction off, the horizon must stay at the same
  // screen coordinate when the lens grows by 16 points at the top.
  for (let y = 64; y < 96; y++) {
    const expected = rgb(soft, y)
    assert.ok(rgb(pull, y + 16).every((c, i) => Math.abs(c - expected[i]) <= 2))
  }
}

// Two stacked cards viewed down x=80. Move the cards sideways to probe
// the ends of the bridge and both corners with the same one-pixel strip.
export function contactFrames() {
  const box = { x: 0, y: 0, width: 160, height: 176 }
  const scene = { ...box, width: 192, height: 192 }
  const settings = optics({ blur: 0, refraction: 0, dispersion: 0, adaptive: false })
  const frame = (light, y, x = 8, gap = 10) => ({
    ...uniforms(box, scene, 999, settings, [80, y], 0, light),
    ...groupUniforms([
      { x, y: 10, width: 144, height: 64, radius: 8, light },
      { x, y: 74 + gap, width: 144, height: 64, radius: 30, light: light * 0.3 },
    ]),
  })
  return [
    frame(0, 26),
    frame(0.35, 26),
    frame(1, 26),
    frame(1, 58),
    frame(1, 26, 72),
    frame(0, 58),
    frame(1, 26, 8, 11),
  ]
}

export function checkContact([rest, hover, nearTop, nearBottom, end, released, apart]) {
  const alpha = (strip, y) => strip[4 * y + 3]
  const blue = (strip, y) => strip[4 * y + 2]
  assert.equal(alpha(rest, 79), 0)
  assert.equal(alpha(hover, 79), 0)
  assert.equal(alpha(apart, 79), 0, 'a drag can break the bridge before release')
  for (let y = 73; y <= 84; y++) assert.equal(alpha(nearTop, y), 255)
  assert.equal(alpha(end, 79), 0, 'flat edges meet at the center first')
  assert.equal(alpha(end, 12), 255, 'small corner retains glass')
  assert.equal(alpha(end, 86), 0, 'large corner is transparent')
  assert.ok(blue(nearTop, 12) > blue(nearBottom, 12) + 20, 'inner highlight follows contact')
  assert.ok(blue(nearBottom, 71) > blue(nearTop, 71) + 20)
  assert.ok(blue(nearTop, 26) > blue(rest, 26) + 30, 'light under the finger')
  assert.ok(blue(nearBottom, 94) > blue(released, 94) + 3, 'light reaches the adjacent card')
}
