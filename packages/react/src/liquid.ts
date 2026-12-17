import { onRelease, rowKeys } from './input.js'
import { useLayoutEffect, useRef } from 'react'
import {
  leadingEdge,
  trailingEdge,
  liquidShape,
  scrubSpring,
  scrubTrail,
  liftSpring,
  scrubTarget,
  itemAttraction,
  spring,
  type SpringState,
} from '@prism-glass/core'

type Kind = 'segment' | 'tab' | 'dock' | 'toolbar' | 'navigation'
const still = (position: number) => ({ position, velocity: 0 })
function advance(state: SpringState, target: number, dt: number, config = leadingEdge) {
  const next = spring(state, target, dt, config.stiffness, config.damping)
  return Math.abs(next.position - target) < 0.035 && Math.abs(next.velocity) < 0.5
    ? still(target)
    : next
}

// Keep one simulation alive across renders. Layout and interaction only change
// its targets, including when a second tap arrives before the first settles.
export function useLiquid(kind: Kind, repaint?: (node: HTMLElement) => void) {
  const ref = useRef<HTMLDivElement>(null)
  const refresh = useRef<() => void>(undefined)
  useLayoutEffect(() => {
    const node = ref.current
    const row = node?.parentElement
    if (!node || !row) return
    const toolbar = kind === 'toolbar'
    const navigation = kind === 'navigation'
    const dock = kind === 'dock'
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const rim = node.querySelector('path')
    let head = still(0),
      tail = still(0),
      width = still(0),
      pressure = still(0)
    let visibility = still(toolbar ? 0 : 1)
    let x = 0,
      w = 0,
      h = 0,
      last = 0,
      frame = 0,
      hide = 0
    let preview: HTMLElement | null = null
    let pointer: { id: number; start: number; top: number; dragging: boolean; x?: number } | undefined
    let rowWidth = 0
    let items: HTMLElement[] = []
    let cells: { node: HTMLElement; label: HTMLElement | null; center: number; width: number }[] = []
    const paint = (now: number) => {
      frame = 0
      const dt = Math.max(0, now - last) / 1000
      last = now
      const alpha = toolbar && !preview ? 0 : 1
      const lift = pointer && preview && !media.matches ? 1 : 0
      if (media.matches || dt > 0.5) {
        head = tail = still(x)
        width = still(w)
        pressure = still(0)
        visibility = still(alpha)
      } else {
        head = advance(head, x, dt, pointer?.dragging ? scrubSpring : leadingEdge)
        tail = advance(tail, x, dt, pointer?.dragging ? scrubTrail : trailingEdge)
        width = advance(width, w, dt, pointer?.dragging ? scrubSpring : leadingEdge)
        pressure = advance(pressure, lift, dt, liftSpring)
        visibility = advance(visibility, alpha, dt)
      }
      const shape = liquidShape(head.position, tail.position, width.position, h, pressure.position)
      node.style.transform = `translate3d(${shape.left}px,0,0) scaleY(${shape.scaleY})`
      if (kind === 'segment' || kind === 'tab')
        node.style.setProperty('--pg-lift', String(shape.energy))
      node.style.width = shape.length + 'px'
      node.style.clipPath = shape.tension > 0.003 ? 'path("' + shape.path + '")' : ''
      if (rim) rim.setAttribute('d', shape.path)
      if (toolbar) node.style.opacity = String(visibility.position)
      for (const cell of cells) {
        if (!cell.label) continue
        const offset = cell.center - head.position
        const shift = itemAttraction(offset, cell.width, shape.energy, dock)
        cell.label.style.translate =
          shift.y && !cell.node.matches(':disabled') ? `${shift.x}px ${shift.y}px` : ''
      }
      if (!toolbar && !dock) repaint?.(node)
      if (
        head.velocity ||
        tail.velocity ||
        width.velocity ||
        pressure.velocity ||
        visibility.velocity ||
        head.position !== x ||
        tail.position !== x ||
        width.position !== w ||
        pressure.position !== lift ||
        visibility.position !== alpha
      )
        frame = requestAnimationFrame(paint)
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => update())
    const update = () => {
      const current = Array.from(
        row.querySelectorAll<HTMLElement>(
          navigation
            ? ':scope > a'
            : toolbar
              ? ':scope > button, :scope > .pg-fold button'
              : ':scope > button',
        ),
      )
      if (items.length !== current.length || current.some((el, i) => el !== items[i])) {
        observer?.disconnect()
        observer?.observe(row!)
        items = current
        items.forEach((item) => observer?.observe(item))
      }
      // A resize changes the coordinate system. Never animate from an
      // offscreen position or commit a preview from the previous layout.
      const nextWidth = row.clientWidth
      const resized = rowWidth !== nextWidth
      rowWidth = nextWidth
      if (preview && (resized || !items.includes(preview) || preview.matches(':disabled'))) {
        preview = null
        pointer = undefined
      }
      const active =
        preview ??
        (toolbar
          ? null
          : items.find((el) => el.matches(navigation ? '[aria-current=page]' : '[aria-pressed=true]')))
      if (!active && (!toolbar || !w)) {
        node.hidden = true
        cancelAnimationFrame(frame)
        frame = w = 0
        return
      }
      node.hidden = false
      h = node.offsetHeight
      if (!h) return
      const initial = resized || !w || (toolbar && !visibility.position)
      cells = items.map((el) => ({
        node: el,
        label: el.querySelector<HTMLElement>(':scope > .pg-choice-content'),
        center: el.offsetLeft + el.offsetWidth / 2,
        width: Math.max(1, el.offsetWidth),
      }))
      const cell = cells.find((c) => c.node === active)
      if (cell) {
        w = dock ? h : cell.width
        x = pointer?.x ?? cell.center
      }
      if (initial) {
        head = tail = still(x)
        width = still(w)
      }
      if (!frame || initial || media.matches) {
        cancelAnimationFrame(frame)
        last = performance.now()
        paint(last)
      }
    }
    const button = (e: Event) =>
      items.find((el) => el.contains(e.target as Node) && !el.matches(':disabled')) ?? null
    const show = (el: HTMLElement | null) => {
      window.clearTimeout(hide)
      if (preview === el) return
      preview = el
      update()
    }
    const leave = () => {
      if (!toolbar) return
      window.clearTimeout(hide)
      hide = window.setTimeout(() => show(null), 190)
    }
    const hover = (e: PointerEvent) => {
      if (toolbar && e.pointerType === 'mouse') {
        const el = button(e)
        if (el) show(el)
      }
    }
    const down = (e: PointerEvent) => {
      const el = button(e)
      if (!el || !e.isPrimary || e.button !== 0 || navigation) return
      if (toolbar) {
        row.style.setProperty(
          '--pg-pull',
          ((e.clientX - row.getBoundingClientRect().left) / row.offsetWidth - 0.5) * 12 + 'px',
        )
        return show(el)
      }
      pointer = { id: e.pointerId, start: e.clientX, top: e.clientY, dragging: false }
      // Start previewing immediately, even for a stationary touch. Selection
      // stays controlled until the click or release of a horizontal drag.
      show(el)
    }
    const move = (e: PointerEvent) => {
      if (pointer?.id !== e.pointerId) return
      if (!pointer.dragging) {
        const dx = Math.abs(e.clientX - pointer.start)
        const dy = Math.abs(e.clientY - pointer.top)
        if (dy > 6 && dy > dx) return cancel()
        if (dx <= 6) return
        row.setPointerCapture(e.pointerId)
      }
      pointer.dragging = true
      const box = row.getBoundingClientRect()
      const local =
        row.scrollLeft + ((e.clientX - box.left) * row.offsetWidth) / box.width - row.clientLeft
      const target = cells.find((c) => Math.abs(c.center - local) <= c.width / 2)
      if (!target || target.node.matches(':disabled')) return
      pointer.x = scrubTarget(
        local,
        target.center,
        target.width,
        cells[0]!.center,
        cells.at(-1)!.center,
      )
      if (preview !== target.node) show(target.node)
      else {
        x = pointer.x
        if (!frame) {
          last = performance.now()
          frame = requestAnimationFrame(paint)
        }
      }
    }
    const cancel = () => {
      pointer = undefined
      row.style.removeProperty('--pg-pull')
      show(null)
    }
    const release = (e: PointerEvent) => {
      if (toolbar) {
        row.style.removeProperty('--pg-pull')
        if (e.pointerType !== 'mouse' || e.type !== 'pointerup') leave()
        return
      }
      if (pointer?.id !== e.pointerId) return
      const drag = pointer.dragging
      pointer = undefined
      if (!drag) return show(null)
      const box = row.getBoundingClientRect()
      const local =
        row.scrollLeft + ((e.clientX - box.left) * row.offsetWidth) / box.width - row.clientLeft
      const target = cells.find((c) => Math.abs(c.center - local) <= c.width / 2)
      if (
        e.type === 'pointerup' &&
        e.clientY >= box.top &&
        e.clientY <= box.bottom &&
        target &&
        !target.node.matches(':disabled')
      ) {
        target.node.focus({ preventScroll: true })
        target.node.click()
      }
      show(null)
    }
    refresh.current = update
    media.addEventListener('change', update)
    if (!navigation) row.addEventListener('keydown', rowKeys)
    row.addEventListener('pointerover', hover)
    row.addEventListener('pointerleave', leave)
    row.addEventListener('pointerdown', down)
    row.addEventListener('pointermove', move)
    const stop = onRelease((e) => (e ? release(e) : cancel()))
    return () => {
      refresh.current = undefined
      media.removeEventListener('change', update)
      row.removeEventListener('keydown', rowKeys)
      row.removeEventListener('pointerover', hover)
      row.removeEventListener('pointerleave', leave)
      row.removeEventListener('pointerdown', down)
      row.removeEventListener('pointermove', move)
      stop()
      window.clearTimeout(hide)
      observer?.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [kind, repaint])
  useLayoutEffect(() => refresh.current?.())
  return ref
}

/** Attach the returned ref to a decorative layer inside a positioned text container.
 * The target can be any descendant. Keep the text in its original inline layout. */
export function useTextHighlight(target: import('react').RefObject<HTMLElement | null>) {
  const ref = useRef<HTMLDivElement>(null)
  const refresh = useRef<() => void>(undefined)
  useLayoutEffect(() => {
    const node = ref.current
    const parent = node?.parentElement
    if (!node || !parent) return
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    let observed: HTMLElement | null = null
    let frame = 0,
      last = 0,
      center = 0,
      top = 0,
      width = 0,
      height = 0
    let head = still(0),
      tail = still(0),
      size = still(0)
    const paint = (time: number) => {
      frame = 0
      const dt = Math.max(0, time - last) / 1000
      last = time
      if (media.matches || dt > 0.5) {
        head = tail = still(center)
        size = still(width)
      } else {
        head = advance(head, center, dt, scrubSpring)
        tail = advance(tail, center, dt, scrubTrail)
        size = advance(size, width, dt, scrubSpring)
      }
      const shape = liquidShape(head.position, tail.position, size.position, height)
      node.style.transform = 'translate3d(' + shape.left + 'px,' + top + 'px,0)'
      node.style.width = shape.length + 'px'
      node.style.height = height + 'px'
      node.style.clipPath = 'path("' + shape.path + '")'
      if (
        head.velocity ||
        tail.velocity ||
        size.velocity ||
        head.position !== center ||
        tail.position !== center ||
        size.position !== width
      )
        frame = requestAnimationFrame(paint)
    }
    const observer = new ResizeObserver(() => update())
    const update = () => {
      const active = target.current
      if (observed !== active) {
        if (observed) observer.unobserve(observed)
        observed = active
        if (active) observer.observe(active)
      }
      const rect = active?.getBoundingClientRect()
      if (!rect?.width || !rect.height) {
        node.hidden = true
        cancelAnimationFrame(frame)
        frame = width = 0
        return
      }
      const origin = parent.getBoundingClientRect()
      const y = rect.top - origin.top - parent.clientTop + parent.scrollTop
      const enter = !width || Math.abs(y - top) > rect.height / 2
      center = rect.left - origin.left - parent.clientLeft + parent.scrollLeft + rect.width / 2
      width = rect.width + 4
      height = rect.height
      top = y
      node.hidden = false
      if (enter) {
        head = tail = still(center)
        size = still(width * 0.78)
      }
      if (!frame || enter || media.matches) {
        cancelAnimationFrame(frame)
        last = performance.now()
        paint(last)
      }
    }
    observer.observe(parent)
    refresh.current = update
    media.addEventListener('change', update)
    return () => {
      refresh.current = undefined
      observer.disconnect()
      media.removeEventListener('change', update)
      cancelAnimationFrame(frame)
    }
  }, [target])
  useLayoutEffect(() => refresh.current?.())
  return ref
}
