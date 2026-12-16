import { useLayoutEffect, useRef } from 'react'
import { clamp, spring } from '@prism-glass/core'
import type { SceneRenderer } from './renderer.js'

export function useThumb(checked: boolean, disabled: boolean | undefined, scene?: SceneRenderer) {
  const cap = useRef<HTMLSpanElement>(null)
  const position = useRef({ position: Number(checked), velocity: 0 })
  const suppressed = useRef(false)
  const change = useRef<(value: boolean) => void>(() => {})
  useLayoutEffect(() => {
    const el = cap.current!
    const button = el.parentElement!
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const rtl = getComputedStyle(button).direction === 'rtl'
    const travel =
      (rtl ? -1 : 1) * (parseFloat(getComputedStyle(button).getPropertyValue('--pg-travel')) || 22)
    const target = Number(checked)
    let frame = 0,
      last = 0
    let drag: { id: number; x: number; initial: number; moved: boolean } | undefined
    function paint(held = false) {
      const { position: x, velocity } = position.current
      const scale = reduce.matches
        ? ''
        : held
          ? ' scale(1.22,1.14)'
          : ' scale(' + (1 + Math.min(0.2, Math.abs(velocity) * 0.018)) + ',1)'
      el.style.transform = 'translateX(' + x * travel + 'px)' + scale
      el.style.setProperty(
        '--pg-clear',
        String(held ? 0.94 : Math.min(0.96, 0.38 + Math.abs(velocity) * 0.08)),
      )
      scene?.repaint(el)
    }
    function settle(now: number) {
      position.current = reduce.matches
        ? { position: target, velocity: 0 }
        : spring(position.current, target, last ? (now - last) / 1000 : 0, 340, 26)
      last = now
      paint()
      frame =
        position.current.position === target && position.current.velocity === 0
          ? 0
          : requestAnimationFrame(settle)
    }
    function down(e: PointerEvent) {
      if (disabled || !e.isPrimary || e.button !== 0 || drag) return
      suppressed.current = false
      button.setPointerCapture(e.pointerId)
      cancelAnimationFrame(frame)
      drag = { id: e.pointerId, x: e.clientX, initial: position.current.position, moved: false }
      paint(true)
    }
    function move(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return
      const dx = e.clientX - drag.x
      if (!drag.moved && Math.abs(dx) < 4) return
      drag.moved = true
      position.current = { position: clamp(drag.initial + dx / travel), velocity: 0 }
      paint(true)
    }
    function end(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return
      const box = button.getBoundingClientRect()
      const valid = e.type === 'pointerup' && e.clientY >= box.top - 10 && e.clientY <= box.bottom + 10
      suppressed.current = drag.moved || !valid || e.clientX < box.left || e.clientX > box.right
      const next = position.current.position >= 0.5
      const commit = valid && drag.moved && next !== checked
      drag = undefined
      last = 0
      settle(performance.now())
      if (commit) change.current(next)
    }
    function click(e: MouseEvent) {
      if (suppressed.current && e.detail) {
        e.preventDefault()
        e.stopPropagation()
      }
      suppressed.current = false
    }
    settle(performance.now())
    button.addEventListener('pointerdown', down)
    button.addEventListener('pointermove', move)
    button.addEventListener('pointerup', end)
    button.addEventListener('pointercancel', end)
    button.addEventListener('lostpointercapture', end)
    button.addEventListener('click', click)
    return () => {
      cancelAnimationFrame(frame)
      button.removeEventListener('pointerdown', down)
      button.removeEventListener('pointermove', move)
      button.removeEventListener('pointerup', end)
      button.removeEventListener('pointercancel', end)
      button.removeEventListener('lostpointercapture', end)
      button.removeEventListener('click', click)
    }
  }, [checked, disabled, scene])
  return { cap, change }
}
