import {
  leadingEdge,
  trailingEdge,
  scrubTrail,
  scrubSpring,
  liftSpring,
  spring,
} from '@prism-glass/core'

const rest = (position: number) => ({ position, velocity: 0 })
export function at(center: number, width: number, pressure = 0) {
  return { head: rest(center), tail: rest(center), size: rest(width), pressure: rest(pressure) }
}
export function advance(
  previous: ReturnType<typeof at>,
  center: number,
  width: number,
  held: boolean,
  dragging: boolean,
  seconds: number,
) {
  // Finish a delayed transition after a long pause in the JS thread.
  if (seconds > 0.5) return { frame: at(center, width, Number(held)), moving: false }
  let moving = false
  function move(state: ReturnType<typeof rest>, target: number, config: typeof leadingEdge) {
    const value = spring(state, target, seconds, config.stiffness, config.damping)
    if (Math.abs(value.position - target) < 0.035 && Math.abs(value.velocity) < 0.5) return rest(target)
    moving = true
    return value
  }
  const frame = {
    head: move(previous.head, center, dragging ? scrubSpring : leadingEdge),
    tail: move(previous.tail, center, dragging ? scrubTrail : trailingEdge),
    size: move(previous.size, width, dragging ? scrubSpring : leadingEdge),
    pressure: move(previous.pressure, Number(held), liftSpring),
  }
  return { frame, moving }
}
