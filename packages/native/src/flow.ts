import { spring } from '@prism-glass/core'
type Edge = {
  position: number
  velocity: number
}
export type Span = {
  left: number
  right: number
}
export type Flow = {
  left: Edge
  right: Edge
}
// Unit mass, critical damping: no overshoot past a word.
function critical(rate: number) {
  return { stiffness: rate * rate, damping: 2 * rate }
}
/** The edge that reaches the next word. */
export const flowLead = critical(14)
/** The edge that lets go of the previous word. It is slower, so both words stay lit for a moment. */
export const flowTrail = critical(8)
const rest = (position: number) => ({ position, velocity: 0 })
export function flowAt({ left, right }: Span): Flow {
  return { left: rest(left), right: rest(right) }
}
/** Move both edges toward the target. The edge in the direction of travel leads. */
export function flowAdvance(previous: Flow, target: Span, seconds: number) {
  if (seconds > 0.5) return { frame: flowAt(target), moving: false }
  const travel = target.left + target.right - (previous.left.position + previous.right.position)
  const leftLeads = travel <= 0
  const rightLeads = travel >= 0
  let moving = false
  function move(state: Edge, goal: number, lead: boolean) {
    const config = lead ? flowLead : flowTrail
    const next = spring(state, goal, seconds, config.stiffness, config.damping)
    if (Math.abs(next.position - goal) < 0.05 && Math.abs(next.velocity) < 0.5) return rest(goal)
    moving = true
    return next
  }
  const frame: Flow = {
    left: move(previous.left, target.left, leftLeads),
    right: move(previous.right, target.right, rightLeads),
  }
  return { frame, moving }
}
/**
 * A rounded bar from `left` to `right`. With `tension` above zero the top and
 * bottom edges draw in at the middle like a liquid bridge. Coordinates of the
 * path start at `left`.
 */
export function flowShape(left: number, right: number, height: number, radius: number, tension = 0) {
  const length = Math.max(1, right - left)
  const r = Math.max(0, Math.min(radius, height / 2, length / 2))
  tension = Math.max(0, Math.min(1, tension))
  const neck = height * 0.16 * tension
  const mid = length / 2
  const k = Math.max(0, mid - r) * 0.5
  const h = height
  const path =
    `M${r} 0` +
    `C${r + k} 0 ${mid - k} ${neck} ${mid} ${neck}` +
    `C${mid + k} ${neck} ${length - r - k} 0 ${length - r} 0` +
    `A${r} ${r} 0 0 1 ${length} ${r}` +
    `L${length} ${h - r}` +
    `A${r} ${r} 0 0 1 ${length - r} ${h}` +
    `C${length - r - k} ${h} ${mid + k} ${h - neck} ${mid} ${h - neck}` +
    `C${mid - k} ${h - neck} ${r + k} ${h} ${r} ${h}` +
    `A${r} ${r} 0 0 1 0 ${h - r}` +
    `L0 ${r}` +
    `A${r} ${r} 0 0 1 ${r} 0Z`
  return { left, length, path, tension, scaleY: 1, energy: tension * 0.5 }
}
/** The waist follows the speed difference of the edges. It is zero at rest and never jumps on a new target. */
export function flowTension(frame: Flow, height: number) {
  return Math.tanh(Math.abs(frame.right.velocity - frame.left.velocity) / Math.max(1, 6 * height))
}
/** Where a row's highlight drains to, and where the next row's highlight starts. */
export function handover(
  from: Span,
  to: Span,
  forward: boolean,
  rtl: boolean,
): { exit: Span; enter: Span } {
  // Forward reading moves toward the right in left-to-right text and toward
  // the left in right-to-left text. The old row drains on that side, and the
  // new row fills from the other side.
  const rightward = forward !== rtl
  const exit = rightward
    ? { left: from.right, right: from.right }
    : { left: from.left, right: from.left }
  const enter = rightward ? { left: to.left, right: to.left } : { left: to.right, right: to.right }
  return { exit, enter }
}
