import { PNG } from 'pngjs'
import { writeFileSync } from 'node:fs'

const size = 1024
const icon = new PNG({ width: size, height: size })
for (let y = 0; y < size; y++)
  for (let x = 0; x < size; x++) {
    const glow = Math.exp(-((x - 120) ** 2 + (y - 90) ** 2) / 460000)
    let color = [38 + 108 * glow, 26 + 96 * glow, 96 + 144 * glow]
    for (const level of [1, 0, -1]) {
      const dx = Math.abs(x - 512),
        dy = y - 512 - level * 148
      const distance = (dx + Math.abs(dy) * 2 - 320) / Math.sqrt(5)
      const border =
        level === -1
          ? Math.abs(distance)
          : Math.max(Math.abs((dx + dy * 2 - 320) / Math.sqrt(5)), dx - 320, -dy)
      if (distance < 0)
        color = color.map((c, i) => c + (255 - c) * (0.12 + (0.28 * x) / size + 0.04 * i))
      const shine = Math.min(1, Math.max(0, 23 - border))
      color = color.map((c) => Math.round(c + (255 - c) * shine))
    }
    const offset = 4 * (y * size + x)
    icon.data.set(color, offset)
    icon.data[offset + 3] = 255
  }
writeFileSync('assets/icon.png', PNG.sync.write(icon, { colorType: 2 }))
