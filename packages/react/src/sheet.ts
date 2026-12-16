import {
  formMetrics,
  sheetGeometry,
  sheetLift,
  sheetMetrics,
  sheetTarget,
  spring,
  type Rect,
} from '@prism-glass/core'

// Installed only while a sheet or form is in the top layer.
export function installSheet(
  el: HTMLDialogElement,
  close: () => void,
  form: boolean,
  repaint?: (node: HTMLElement) => void,
) {
  const grip = el.querySelector<HTMLElement>(form ? '.pg-form-title' : '.pg-grabber')!
  const body = el.querySelector<HTMLElement>('.pg-panel-body')!
  const header = el.querySelector<HTMLElement>('.pg-sheet-header')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const events = new AbortController()
  const options = { signal: events.signal }
  let metrics = sheetMetrics(1, 1, 0),
    center = 0,
    bottom = 0
  let lift = 0,
    target = 0,
    frame = 0,
    last = 0,
    velocity = 0
  let blocked = false
  type Drag = {
    id: number
    x: number
    y: number
    prev: number
    time: number
    initial: number
    scroll: number
    body: boolean
    owner: 'pending' | 'scroll' | 'sheet'
  }
  let drag: Drag | null = null

  function updateEdge() {
    header.toggleAttribute('data-edge', body.scrollTop > 0)
  }
  body.addEventListener('scroll', updateEdge, { ...options, passive: true })
  updateEdge()

  function revealFocus() {
    const field = document.activeElement
    if (!(field instanceof HTMLElement) || !body.contains(field)) return
    const rect = field.getBoundingClientRect()
    const top = header.getBoundingClientRect().bottom
    const bottom = body.getBoundingClientRect().bottom
    if (rect.top < top) body.scrollTop += rect.top - top
    else if (rect.bottom > bottom) body.scrollTop += rect.bottom - bottom
  }
  body.addEventListener('focusin', revealFocus, options)

  function paint(moving = false) {
    if (form) {
      el.style.setProperty('--pg-pull', -lift + 'px')
      return
    }
    const wasMoving = el.hasAttribute('data-resizing')
    el.toggleAttribute('data-resizing', moving)
    const box = sheetGeometry(metrics, lift)
    const style = el.style
    style.width = box.width + 'px'
    style.height = box.height + 'px'
    style.left = center - box.width / 2 + 'px'
    style.top = bottom - box.bottom - box.height + 'px'
    el.toggleAttribute('data-opaque', box.opacity === 1)
    style.setProperty('--pg-radius', 36 * (1 - box.opacity) + 'px')
    style.setProperty('--pg-opacity', String(0.32 + box.opacity * 0.68))
    // ResizeObserver handles size changes. Translations and resolution changes
    // also need a fresh sample when the dimensions stay constant.
    if (lift <= 0 || wasMoving !== moving) repaint?.(el.firstElementChild as HTMLElement)
  }
  function layout(view: Rect) {
    const css = getComputedStyle(el)
    const safe = (edge: string) => parseFloat(css.getPropertyValue('--pg-safe-' + edge)) || 0
    const left = safe('left'),
      right = safe('right')
    center = view.x + (view.width + left - right) / 2
    bottom = view.y + view.height
    const top = Math.max(12, safe('top'))
    const next = form
      ? formMetrics(view.width - left - right, view.height, top)
      : sheetMetrics(view.width - left - right, view.height, top)
    if (form) {
      el.style.width = next.width + 'px'
      el.style.height = next.large + 'px'
      el.style.left = center - next.width / 2 + 'px'
      el.style.top = bottom - next.inset - next.large + 'px'
      el.style.setProperty('--pg-radius', next.inset ? '36px' : '0px')
    }
    if (next.travel !== metrics.travel || (form && next.large !== metrics.large)) {
      cancelAnimationFrame(frame)
      drag = null
      lift = target * next.travel
    }
    metrics = next
    paint()
    revealFocus()
  }
  function tick(time: number) {
    const end = target * metrics.travel
    const state = spring({ position: lift, velocity }, end, (time - last) / 1000, 420, 39)
    last = time
    const done =
      reduced.matches || (Math.abs(end - state.position) < 0.2 && Math.abs(state.velocity) < 8)
    lift = done ? end : state.position
    velocity = done ? 0 : state.velocity
    paint(!done)
    if (!done) frame = requestAnimationFrame(tick)
  }
  function settle(next: number, speed = 0) {
    cancelAnimationFrame(frame)
    if (next < 0) {
      paint()
      close()
      return
    }
    target = next
    if (!form) {
      grip.setAttribute('aria-expanded', String(!!target))
      grip.setAttribute('aria-label', target ? 'Collapse sheet' : 'Expand sheet')
    }
    velocity = Math.max(-1800, Math.min(1800, speed))
    last = performance.now()
    tick(last)
  }

  function begin(id: number, x: number, y: number, node: EventTarget | null) {
    blocked = false
    if (
      !(node instanceof Element) ||
      (form && node.closest('input')) ||
      node.closest('input[type=range],textarea,select,[contenteditable=true]')
    )
      return
    const content = body.contains(node)
    if (!content && !grip.contains(node)) return
    drag = {
      id,
      x,
      y,
      prev: y,
      time: performance.now(),
      initial: lift,
      scroll: body.scrollTop,
      body: content,
      owner: 'pending',
    }
  }
  function move(x: number, y: number, touch: boolean) {
    const d = drag
    if (!d) return false
    const dy = y - d.y,
      dx = x - d.x
    if (d.owner === 'pending') {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) return false
      if (Math.abs(dx) > Math.abs(dy)) {
        drag = null
        return false
      }
      if (d.body && (d.scroll > 0 || (dy < 0 && lift >= metrics.travel - 1))) {
        if (touch) {
          drag = null
          return false
        }
        d.owner = 'scroll'
      } else {
        d.owner = 'sheet'
        cancelAnimationFrame(frame)
        d.initial = lift
      }
      blocked = true
    }
    if (d.owner === 'scroll') body.scrollTop = d.scroll - dy
    else {
      const now = performance.now()
      velocity = ((d.prev - y) * 1000) / Math.max(8, now - d.time)
      d.prev = y
      d.time = now
      lift = sheetLift(metrics, d.initial, dy, touch)
      paint(true)
    }
    return true
  }
  function end(cancel = false) {
    const d = drag
    drag = null
    if (d?.owner !== 'sheet') return
    const speed = cancel || performance.now() - d.time > 80 ? 0 : velocity
    settle(cancel ? target : sheetTarget(lift, speed, metrics), speed)
  }
  // Touch events let the browser keep native momentum for a list gesture.
  // Capture on the actual target to preserve clicks and avoid global move handlers.
  el.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) {
        end(true)
        return
      }
      const t = e.touches[0]!
      begin(-1, t.clientX, t.clientY, e.target)
    },
    { ...options, passive: true },
  )
  el.addEventListener(
    'touchmove',
    (e) => {
      if (drag?.id !== -1) return
      const t = e.touches[0]!
      if (!e.cancelable) end(true)
      else if (move(t.clientX, t.clientY, true)) e.preventDefault()
    },
    { ...options, passive: false },
  )
  el.addEventListener('touchend', () => end(), options)
  el.addEventListener('touchcancel', () => end(true), options)
  el.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'touch' || e.button !== 0 || !e.isPrimary) return
      begin(e.pointerId, e.clientX, e.clientY, e.target)
      if (drag && e.target instanceof Element) e.target.setPointerCapture(e.pointerId)
    },
    options,
  )
  el.addEventListener(
    'pointermove',
    (e) => {
      if (drag?.id === e.pointerId && move(e.clientX, e.clientY, false)) e.preventDefault()
    },
    options,
  )
  el.addEventListener(
    'pointerup',
    (e) => {
      if (drag?.id === e.pointerId) end()
    },
    options,
  )
  for (const name of ['pointercancel', 'lostpointercapture'] as const)
    el.addEventListener(
      name,
      (e) => {
        if (drag?.id === e.pointerId) end(true)
      },
      options,
    )
  window.addEventListener('blur', () => end(true), options)
  el.addEventListener(
    'click',
    (e) => {
      if (blocked && e.detail) {
        e.preventDefault()
        e.stopPropagation()
      }
      blocked = false
    },
    { ...options, capture: true },
  )
  if (!form) {
    grip.addEventListener('click', () => settle(1 - target), options)
    grip.addEventListener(
      'keydown',
      (e) => {
        if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
          e.preventDefault()
          settle(Number(e.key === 'ArrowUp' || e.key === 'End'))
        }
      },
      options,
    )
  }
  return {
    layout,
    freeze() {
      drag = null
      cancelAnimationFrame(frame)
    },
    dispose() {
      cancelAnimationFrame(frame)
      events.abort()
    },
  }
}
