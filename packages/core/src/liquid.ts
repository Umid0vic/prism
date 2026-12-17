// Unit mass, critical damping. The lag between the two centers follows
// the speed of travel without a separate animation clock for deformation.
function critical(rate: number) {
  return { stiffness: rate * rate, damping: 2 * rate, mass: 1 }
}
export const leadingEdge = critical(22)
export const trailingEdge = critical(14)
export const scrubTrail = critical(28)
export const scrubSpring = critical(46)
export const liftSpring = critical(30)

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
  return { x: -distance * weight * 5, y: -weight * (dock ? 3 : 1) }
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
  // Bound the lag for long jumps. Smooth the absolute value around
  // zero so neither edge changes speed abruptly when the tail passes.
  const limit = Math.max(1, Math.min(1.05 * width, 1.65 * height))
  const span = limit * Math.tanh((head - tail) / limit)
  const stretch = Math.sqrt(span * span + 1) - 1
  const tension = Math.tanh((1.65 * stretch) / limit)
  const energy = lift + (1 - lift) * tension
  const length = width + stretch
  const left = head - (length + span) / 2
  const mid = height / 2
  const side = Math.min(width / 2, mid)
  const shrink = 1 - tension * 0.16
  const a = span > 0 ? shrink : 1
  const b = span < 0 ? shrink : 1
  const x = side * a
  const y = length - side * b
  const inset = mid * (1 - a)
  const end = mid * (1 - b)
  const neck = mid * tension * (0.31 - 0.1 * lift)
  const center = (x + y) / 2 - (y - x) * (span / limit) * 0.08
  const l = (center - x) * 0.46
  const r = (y - center) * 0.46
  // Equal horizontal handles on both sides of the waist for a
  // continuous tangent even with unequal shoulders.
  const waist = Math.min(l, r)
  const path =
    `M${x} ${inset}` +
    `C${x + l} ${inset} ${center - waist} ${neck} ${center} ${neck}` +
    `S${y - r} ${end} ${y} ${end}` +
    `A${side * b} ${mid * b} 0 0 1 ${y} ${height - end}` +
    `C${y - r} ${height - end} ${center + waist} ${height - neck} ${center} ${height - neck}` +
    `S${x + l} ${height - inset} ${x} ${height - inset}` +
    `A${x} ${mid * a} 0 0 1 ${x} ${inset}Z`
  return { left, length, path, tension, scaleY, energy }
}
