import type { Rect } from './index.js'

export const groupLimit = 8
export const groupInset = 28
export type GlassFace = Rect & { light: number; radius?: number }
export interface GlassGroupOptions {
  label: string
  direction?: 'row' | 'column'
  /** Distance between the fixed hit targets, in logical points. */
  gap?: number
}

/** Sharing a texture requires one material and one sample space for the whole group. */
export function canShareGlass(props: {
  mode?: string
  material?: string
  variant?: string
  disabled?: boolean | null
  optics?: unknown
  sampleAt?: unknown
  tilt?: number
  tintColor?: string
}) {
  return (
    !props.disabled &&
    (props.variant ?? 'glass') === 'glass' &&
    (props.mode ?? 'liquid') === 'liquid' &&
    props.material !== 'clear' &&
    !props.optics &&
    !props.sampleAt &&
    !props.tilt &&
    !props.tintColor
  )
}

/** Centers and half extents in the padded canvas, in logical points. */
export function groupUniforms(faces: GlassFace[]) {
  'worklet'
  const cells: number[] = [],
    heat: number[] = [],
    radii: number[] = []
  for (let i = 0; i < groupLimit; i++) {
    const f = faces[i]
    if (f && f.width > 0 && f.height > 0) {
      cells.push(f.x + f.width / 2, f.y + f.height / 2, f.width / 2, f.height / 2)
      heat.push(f.light)
      radii.push(f.radius != null && Number.isFinite(f.radius) ? f.radius : 999)
    } else {
      cells.push(0, 0, 0, 0)
      heat.push(0)
      radii.push(0)
    }
  }
  return { cells, heat, radii, cellCount: Math.min(groupLimit, faces.length) }
}
