import assert from 'node:assert/strict'
import { optics, uniforms } from '@prism-glass/core'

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
export function parameters(blur, top) {
  const scene = { x: 0, y: 0, width: 192, height: 192 }
  return uniforms(
    { x: 16, y: top, width: 160, height: 176 - top },
    scene,
    30,
    optics({ blur, adaptive: false, refraction: 0, specular: 0, dispersion: 0 }),
    [0, 0],
  )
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
