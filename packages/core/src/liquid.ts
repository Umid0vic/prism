// Both renderers use a faster leading edge and a heavier trail. Keep the
// damping ratios close so a change of direction preserves the silhouette.
export const leadingEdge = { stiffness: 168, damping: 22, mass: 1 }
export const trailingEdge = { stiffness: 72, damping: 16, mass: 1 }

/** A single closed outline for CSS, SVG and Skia. Coordinates are in points.
 * As the two springs separate, the trailing lobe shrinks and the waist
 * narrows. At rest both lobes form one exact capsule. */
export function liquidShape(head: number, tail: number, width: number, height: number) {
  'worklet'
  const limit = Math.max(1, Math.min(1.35 * width + 15, 2.8 * height + 12))
  const span = limit * Math.tanh((head - tail) / limit)
  const tension = Math.min(1, Math.abs(span) / (height * 0.82))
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
  const neck = mid * tension * 0.67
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
  return { left, length, path, tension }
}
