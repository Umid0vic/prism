// Analytic two-tone field. The discontinuity at the exact half-height is
// the calibration line for lensing and is intentionally one texel sharp.
import { PNG } from 'pngjs'
import { writeFileSync } from 'node:fs'

const width = 1920,
  height = 1200
const png = new PNG({ width, height })
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const u = (x + 0.5) / width,
      v = (y + 0.5) / height
    const light = Math.exp(-1.5 * (u - 0.17) ** 2 - 3.1 * (v - 0.56) ** 2)
    const rgb =
      v < 0.5
        ? [116 + 82 * light, 132 + 67 * light, 154 + 58 * light]
        : [15 + 51 * light, 22 + 45 * light, 31 + 42 * light]
    const i = 4 * (y * width + x)
    png.data.set([...rgb.map(Math.round), 255], i)
  }
}
writeFileSync(new URL('../assets/horizon.png', import.meta.url), PNG.sync.write(png))
