// One pointer stream. Deliver movement only to the innermost matching scene
// and its ancestors. A held gesture keeps its original route until release.
type Sink = (event: PointerEvent | null) => void
const sinks = new Map<Element, Set<Sink>>()
const endings = new Set<(event: PointerEvent | null) => void>()
let held: number | undefined
let route: Sink[] = []
let pending: PointerEvent | undefined
let frame = 0
function dispatch(event: PointerEvent) {
  const next: Sink[] = []
  for (let node = event.target as Element | null; node; node = node.parentElement) {
    sinks.get(node)?.forEach((fn) => next.push(fn))
  }
  for (const fn of route) if (!next.includes(fn)) fn(null)
  route = next
  for (const fn of route) fn(event)
}
function flush() {
  frame = 0
  if (pending) {
    if (held == null) dispatch(pending)
    else for (const fn of route) fn(pending)
    pending = undefined
  }
}
function move(event: PointerEvent) {
  if (!event.isPrimary || (held != null && held !== event.pointerId)) return
  pending = event
  if (!frame) frame = requestAnimationFrame(flush)
}
function clear() {
  cancelAnimationFrame(frame)
  frame = 0
  pending = undefined
  held = undefined
  for (const fn of route) fn(null)
  route = []
}
function down(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0 || held != null) return
  clear()
  held = event.pointerId
  dispatch(event)
}
function end(event: PointerEvent) {
  if (held === event.pointerId) clear()
  endings.forEach((fn) => fn(event))
}
function reset() {
  clear()
  endings.forEach((fn) => fn(null))
}
function exit(event: PointerEvent) {
  if (held == null && !event.relatedTarget) clear()
}
let controller: AbortController | undefined
function listen() {
  if (controller) return
  controller = new AbortController()
  const opts = { capture: true, passive: true, signal: controller.signal }
  window.addEventListener('pointermove', move, opts)
  window.addEventListener('pointerdown', down, opts)
  window.addEventListener('pointerup', end, opts)
  window.addEventListener('pointercancel', end, opts)
  window.addEventListener('pointerout', exit, opts)
  window.addEventListener('blur', reset, opts)
  document.addEventListener('visibilitychange', reset, opts)
}
function dispose() {
  if (sinks.size || endings.size) return
  controller?.abort()
  controller = undefined
  clear()
}
export function track(node: Element, fn: Sink) {
  listen()
  const group = sinks.get(node) ?? new Set<Sink>()
  sinks.set(node, group)
  group.add(fn)
  return () => {
    route = route.filter((item) => item !== fn)
    group.delete(fn)
    if (!group.size) sinks.delete(node)
    dispose()
  }
}
export function onRelease(fn: Sink) {
  listen()
  endings.add(fn)
  return () => {
    endings.delete(fn)
    dispose()
  }
}
