import { useLayoutEffect, useRef } from 'react'
import { contactPose, spring } from '@prism-glass/core'
import { track } from './input.js'
import type { SceneRenderer } from './renderer.js'

type Kind = 'button' | 'card' | 'inset'
const rest = { x: 0, y: 0, sx: 1, sy: 1 }
const axes = ['x', 'y', 'sx', 'sy'] as const

// Hold the original pointer route until up/cancel, even outside the face.
// Never derive the next displacement from the animated bounding rectangle.
export function useContact<T extends HTMLElement>(kind: Kind | false, scene?: SceneRenderer) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node || !kind) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const inset = kind === 'inset'
    const card = kind === 'card'
    const surface = card ? node : node.querySelector<HTMLElement>('.pg-button-surface')
    const initial = { scale: node.style.scale, translate: node.style.translate }
    let start: { x: number; y: number; width: number } | undefined
    let held = false,
      key = false,
      frame = 0,
      last = 0
    let goal = rest
    const state = {
      x: { position: 0, velocity: 0 },
      y: { position: 0, velocity: 0 },
      sx: { position: 1, velocity: 0 },
      sy: { position: 1, velocity: 0 },
    }
    function clear() {
      node!.style.scale = initial.scale
      if (!inset) node!.style.translate = initial.translate
    }
    const step = (time: number) => {
      const dt = last ? Math.min(0.04, (time - last) / 1000) : 1 / 60
      last = time
      let moving = false
      for (const axis of axes) {
        const target = goal[axis]
        const next = spring(state[axis], target, dt, held ? 640 : 470, held ? 37 : 30)
        if (Math.abs(target - next.position) < 0.0006 && Math.abs(next.velocity) < 0.012)
          state[axis] = { position: target, velocity: 0 }
        else {
          state[axis] = next
          moving = true
        }
      }
      if (!moving && goal === rest) clear()
      else {
        node.style.scale = state.sx.position + ' ' + state.sy.position
        if (!inset) node.style.translate = state.x.position + 'px ' + state.y.position + 'px'
      }
      if (surface) scene?.repaint(surface)
      frame = moving ? requestAnimationFrame(step) : 0
      if (!moving) last = 0
    }
    const aim = (x: number, y: number, down: boolean, first = false) => {
      if (reduce.matches) return
      held = down
      goal = inset
        ? { ...rest, sx: 0.955, sy: 0.955 }
        : contactPose(start?.width ?? node.offsetWidth, x, y, down, card)
      // A tap shorter than a frame must still carry energy into the release.
      if (first)
        for (const axis of ['sx', 'sy'] as const)
          state[axis].velocity = (goal[axis] - state[axis].position) * 24
      if (!frame) frame = requestAnimationFrame(step)
    }
    const release = () => {
      start = undefined
      held = key = false
      if (goal === rest) return
      goal = rest
      if (!frame) frame = requestAnimationFrame(step)
    }
    const stop = track(node, (e) => {
      if (!e) {
        if (!key) release()
        return
      }
      if (reduce.matches || key) return
      const down = e.type === 'pointerdown'
      if (!down && !held && (inset || e.pointerType !== 'mouse')) return
      if (down || !start) {
        const box = node.getBoundingClientRect()
        start = {
          x: down ? e.clientX : box.left + box.width / 2,
          y: down ? e.clientY : box.top + box.height / 2,
          width: box.width,
        }
      }
      if (!inset || down) aim(e.clientX - start.x, e.clientY - start.y, down || held, down)
    })
    const keyboard = (e: KeyboardEvent) => {
      if (e.repeat || !['Enter', ' '].includes(e.key)) return
      if (e.type === 'keyup') release()
      else {
        key = true
        aim(0, 0, true, true)
      }
    }
    const reset = () => {
      release()
      if (reduce.matches) {
        cancelAnimationFrame(frame)
        frame = last = 0
        for (const axis of axes) state[axis] = { position: rest[axis], velocity: 0 }
        clear()
        if (surface) scene?.repaint(surface)
      }
    }
    node.addEventListener('keydown', keyboard)
    node.addEventListener('keyup', keyboard)
    node.addEventListener('blur', release)
    reduce.addEventListener('change', reset)
    return () => {
      stop()
      cancelAnimationFrame(frame)
      clear()
      node.removeEventListener('keydown', keyboard)
      node.removeEventListener('keyup', keyboard)
      node.removeEventListener('blur', release)
      reduce.removeEventListener('change', reset)
    }
  }, [kind, scene])
  return ref
}
