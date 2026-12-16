import {
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { clamp, panelFrame, panelMotion, sampleTrack, spring, type PanelKind } from '@prism-glass/core'

import { installSheet } from './sheet.js'

export function useOverlay(menu?: 'menu') {
  const [open, set] = useState(false)
  const anchorRef = useRef<HTMLButtonElement>(null)
  const close = () => set(false)
  return {
    trigger: {
      ref: anchorRef,
      'aria-expanded': open,
      'aria-haspopup': menu ? ('menu' as const) : ('dialog' as const),
      onClick: () => set(true),
    },
    panel: { open, onClose: close, anchorRef },
    close,
  }
}

export function navigateMenu(e: KeyboardEvent<HTMLElement>) {
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
  if (!items.length || e.altKey || e.ctrlKey || e.metaKey) return
  const i = items.indexOf(document.activeElement as HTMLButtonElement)
  let next: number
  switch (e.key) {
    case 'Home':
      next = 0
      break
    case 'End':
      next = items.length - 1
      break
    case 'ArrowDown':
      next = (i + 1) % items.length
      break
    case 'ArrowUp':
      next = (i + items.length - 1) % items.length
      break
    default:
      if (e.key.length !== 1 || e.key === ' ') return
      next = items.findIndex((b) =>
        b.innerText.replace(/^✓/, '').trim().toLowerCase().startsWith(e.key.toLowerCase()),
      )
  }
  e.preventDefault()
  items[next]?.focus()
}

export function usePanel(
  open: boolean,
  kind: PanelKind,
  anchorRef: RefObject<HTMLElement | null> | undefined,
  onClose: () => void,
  repaint?: (node: HTMLElement) => void,
  expandable = false,
  form = false,
) {
  const ref = useRef<HTMLDialogElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  const exit = useRef<(() => void) | null>(null)
  const [present, keep] = useState(open)
  const mounted = open || present
  const [motion] = useState(() => ({ position: 0, velocity: 0 }))
  const drag = useRef<{ id: number; start: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!mounted || !el) return
    const source = anchorRef?.current
    const previous = source ?? document.activeElement
    el.showModal()
    if (kind === 'menu')
      el.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
    if (kind === 'alert')
      el.querySelector<HTMLButtonElement>('.pg-cancel')?.focus({ preventScroll: true })
    const viewport = window.visualViewport
    const sheet = expandable || form ? installSheet(el, () => close.current(), form, repaint) : null
    function origin() {
      if (!el) return
      const box = !form && source?.isConnected ? source.getBoundingClientRect() : null
      const { offsetWidth: w, offsetHeight: h, offsetLeft: x, offsetTop: y } = el
      el.style.setProperty('--pg-dx', (box ? box.x + box.width / 2 - x - w / 2 : 0) + 'px')
      el.style.setProperty(
        '--pg-dy',
        (box ? box.y + box.height / 2 - y - h / 2 : form ? window.innerHeight - y + 48 : h + 48) + 'px',
      )
      el.style.setProperty('--pg-sx', String(box ? box.width / w : 1))
      el.style.setProperty('--pg-sy', String(box ? box.height / h : 1))
    }
    if (sheet)
      exit.current = () => {
        sheet.freeze()
        origin()
      }
    function layout() {
      if (!el) return
      const w = viewport?.width ?? window.innerWidth,
        h = viewport?.height ?? window.innerHeight
      if (sheet) {
        sheet.layout({ x: viewport?.offsetLeft ?? 0, y: viewport?.offsetTop ?? 0, width: w, height: h })
        origin()
        return
      }
      const view = {
        x: (viewport?.offsetLeft ?? 0) + 12,
        y: (viewport?.offsetTop ?? 0) + 12,
        width: Math.max(1, w - 24),
        height: Math.max(1, h - 24),
      }
      el.style.setProperty('--pg-vh', view.height + 'px')
      el.style.setProperty('--pg-vw', view.width + 'px')
      const box = source?.isConnected ? source.getBoundingClientRect() : undefined
      const dest = panelFrame(kind, view, { width: el.offsetWidth, height: el.offsetHeight }, box)
      if (kind === 'alert' || kind === 'dialog') {
        dest.dx = 0
        dest.dy = kind === 'alert' ? 12 : 22
        dest.sx = dest.sy = kind === 'alert' ? 0.9 : 0.93
      }
      if (dest.anchored || source || h < window.innerHeight - 30) {
        el.style.margin = '0'
        el.style.inset = dest.y + 'px auto auto ' + dest.x + 'px'
      } else {
        el.style.margin = ''
        el.style.inset = ''
      }
      el.classList.toggle('pg-anchored', dest.anchored)
      for (const key of ['dx', 'dy', 'sx', 'sy'] as const)
        el.style.setProperty('--pg-' + key, dest[key] + (key[0] === 'd' ? 'px' : ''))
      el.dataset.pointer = dest.pointer ?? ''
      el.style.setProperty('--pg-tip', dest.tip + 'px')
      if (el.firstElementChild instanceof HTMLElement) repaint?.(el.firstElementChild)
    }
    layout()
    const observer = new ResizeObserver(layout)
    if (!sheet) observer.observe(el)
    if (source) observer.observe(source)
    viewport?.addEventListener('resize', layout)
    viewport?.addEventListener('scroll', layout)
    window.addEventListener('resize', layout)
    return () => {
      sheet?.dispose()
      exit.current = null
      observer.disconnect()
      viewport?.removeEventListener('resize', layout)
      viewport?.removeEventListener('scroll', layout)
      window.removeEventListener('resize', layout)
      const restore = el.contains(document.activeElement) || document.activeElement === document.body
      el.close()
      if (restore && previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true })
    }
  }, [mounted, kind, anchorRef, repaint, expandable, form])
  useLayoutEffect(() => {
    const el = ref.current
    if (!mounted || !el) return
    if (open) keep(true)
    else exit.current?.()
    const target = Number(open)
    const tracks = panelMotion(kind, el.classList.contains('pg-anchored'), open)
    const editor = expandable || form
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0,
      last = performance.now()
    const step = (time: number) => {
      const dt = (time - last) / 1000
      last = time
      Object.assign(
        motion,
        reduce.matches
          ? { position: target, velocity: 0 }
          : spring(
              motion,
              target,
              dt,
              editor ? 520 : tracks.stiffness,
              editor ? (form ? 45 : 33) : tracks.damping,
            ),
      )
      const p = motion.position
      const done = Math.abs(target - p) < 0.002 && Math.abs(motion.velocity) < 0.08
      const value = done ? target : Math.max(0, p)
      const at = (out: number[]) => sampleTrack(value, tracks.input, out)
      el.style.setProperty(
        '--pg-remaining',
        String(1 - (editor ? (form ? clamp(value) : value) : at(tracks.travelY))),
      )
      if (tracks.popup) {
        el.style.setProperty('--pg-x-left', String(1 - at(tracks.travelX)))
        el.style.setProperty('--pg-width-left', String(1 - at(tracks.width)))
        el.style.setProperty('--pg-height-left', String(1 - at(tracks.height)))
      }
      el.style.setProperty(
        '--pg-reveal',
        String(editor ? clamp(value * 1.6 - 0.42) : at(tracks.reveal)),
      )
      el.style.opacity = String(clamp(value * (tracks.centered && !editor ? 1.4 : 4)))
      if (done) Object.assign(motion, { position: target, velocity: 0 })
      if (el.firstElementChild instanceof HTMLElement) repaint?.(el.firstElementChild)
      if (!done) frame = requestAnimationFrame(step)
      else if (!open) keep(false)
    }
    step(last)
    return () => cancelAnimationFrame(frame)
  }, [mounted, open, motion, repaint, form, expandable, kind])
  const distance = (e: PointerEvent) => Math.max(0, e.clientY - (drag.current?.start ?? e.clientY))
  const handle = {
    onPointerDown(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = { id: e.pointerId, start: e.clientY }
    },
    onPointerMove(e: PointerEvent) {
      if (drag.current?.id === e.pointerId && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        ref.current?.style.setProperty('--pg-pull', distance(e) + 'px')
    },
    onPointerUp(e: PointerEvent) {
      if (drag.current?.id !== e.pointerId) return
      if (distance(e) > Math.min(96, (ref.current?.offsetHeight ?? 300) * 0.3)) onClose()
    },
    onLostPointerCapture() {
      drag.current = null
      ref.current?.style.removeProperty('--pg-pull')
    },
  }
  return { ref, mounted, handle }
}
