// Both renderers use a faster leading edge and a heavier trail. Keep the
// damping ratios close so a change of direction preserves the silhouette.
export const leadingEdge = { stiffness: 168, damping: 22, mass: 1 }
export const trailingEdge = { stiffness: 72, damping: 16, mass: 1 }
export const scrubSpring = { stiffness: 950, damping: 52, mass: 1 }
export const liftSpring = { stiffness: 560, damping: 33, mass: 1 }

/** Gently favor a choice near its center. Both the pull and its derivative
 * vanish at the boundary, so crossing to another choice stays continuous. */
export function scrubTarget(x: number, center: number, width: number, first: number, last: number) {
  const delta = x - center
  const distance = (2 * delta) / Math.max(1, width)
  const weight = Math.max(0, 1 - distance * distance)
  const target = x - delta * 0.46 * weight * weight
  return Math.max(Math.min(first, last), Math.min(Math.max(first, last), target))
}

/** Draw the nearby labels toward the lens. Use the resting item bounds so
 * the displacement never changes which option a finger is previewing. */
export function itemAttraction(offset: number, width: number, energy: number, dock: boolean) {
  'worklet'
  const distance = offset / Math.max(1, width)
  const proximity = Math.max(0, 1 - Math.abs(distance) / 1.6)
  const weight = energy * proximity * proximity * (3 - 2 * proximity)
  return { x: -distance * weight * 8, y: -weight * (dock ? 6 : 1.5) }
}

/** A single closed outline for CSS, SVG and Skia. Coordinates are in points.
 * As the two springs separate, the trailing lobe shrinks and the waist
 * narrows. At rest both lobes form one exact capsule. */
export function liquidShape(head: number, tail: number, width: number, height: number, pressure = 0) {
  'worklet'
  // A held lens lifts even when the head and tail coincide. Keep the extra
  // radius inside the three-point inset, including at the ends of the row.
  const lift = Math.max(0, Math.min(1, pressure))
  const scaleY = 1 + lift * Math.min(0.42, 4 / Math.max(1, height))
  width += lift * Math.min(4, width * 0.42)
  const limit = Math.max(1, Math.min(1.35 * width + 15, 2.8 * height + 12))
  const span = limit * Math.tanh((head - tail) / limit)
  const tension = Math.min(1, Math.abs(span) / (height * 0.82))
  const energy = lift + (1 - lift) * tension
  const left = head - width / 2 - Math.max(0, span)
  const length = width + Math.abs(span)
  const mid = height / 2
  const side = Math.min(width / 2, mid)
  const shrink = 1 - tension * 0.22
  const a = span > 0 ? shrink : 1
  const b = span < 0 ? shrink : 1
  const x = side * a
  const y = length - side * b
  const inset = mid * (1 - a)
  const end = mid * (1 - b)
  const neck = mid * tension * (0.44 - 0.2 * lift)
  const center = (x + y) / 2 - span * 0.08
  const l = (center - x) * 0.46
  const r = (y - center) * 0.46
  const path =
    `M${x} ${inset}` +
    `C${x + l} ${inset} ${center - l} ${neck} ${center} ${neck}` +
    `S${y - r} ${end} ${y} ${end}` +
    `A${side * b} ${mid * b} 0 0 1 ${y} ${height - end}` +
    `C${y - r} ${height - end} ${center + r} ${height - neck} ${center} ${height - neck}` +
    `S${x + l} ${height - inset} ${x} ${height - inset}` +
    `A${x} ${mid * a} 0 0 1 ${x} ${inset}Z`
  return { left, length, path, tension, scaleY, energy }
}
