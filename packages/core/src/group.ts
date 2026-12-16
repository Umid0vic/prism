import type { Rect } from './index.js'

export const groupLimit = 8
export const groupInset = 28
export type GlassFace = Rect & { light: number }

/** Centers and half extents in the padded canvas, in logical points. */
export function groupUniforms(faces: GlassFace[]) {
  'worklet'
  const cells: number[] = [],
    heat: number[] = []
  for (let i = 0; i < groupLimit; i++) {
    const f = faces[i]
    if (f && f.width > 0 && f.height > 0) {
      cells.push(f.x + f.width / 2, f.y + f.height / 2, f.width / 2, f.height / 2)
      heat.push(f.light)
    } else {
      cells.push(0, 0, 0, 0)
      heat.push(0)
    }
  }
  return { cells, heat, cellCount: Math.min(groupLimit, faces.length) }
}
