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

// Keep existing tab stops. Arrow keys move within the current row only.
export function rowKeys(event: KeyboardEvent) {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
  const row = event.currentTarget as HTMLElement
  const target = event.target
  const vertical = row.dataset.direction === 'column'
  const forward = vertical ? 'ArrowDown' : 'ArrowRight'
  const backward = vertical ? 'ArrowUp' : 'ArrowLeft'
  if (!(target instanceof HTMLElement) || ![backward, forward, 'Home', 'End'].includes(event.key))
    return
  const items = Array.from(
    row.querySelectorAll<HTMLElement>(
      ':scope > button:enabled,:scope > .pg-card-target:not([aria-disabled="true"]),:scope > .pg-fold:not([inert]) button:enabled',
    ),
  )
  const index = items.indexOf(target)
  if (index === -1) return
  event.preventDefault()
  const step =
    (event.key === forward) !== (!vertical && getComputedStyle(row).direction === 'rtl') ? 1 : -1
  const next =
    items[
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : (index + step + items.length) % items.length
    ]!
  next.focus({ preventScroll: true })
  if (next !== target && row.classList.contains('pg-row')) next.click()
}
