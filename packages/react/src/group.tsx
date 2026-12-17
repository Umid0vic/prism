import { createContext, useLayoutEffect, useRef, type ReactNode } from 'react'
import {
  buttonResponse,
  spring,
  type ButtonContact,
  groupInset,
  type Optics,
  type GlassGroupOptions,
} from '@prism-glass/core'
import type { SceneRenderer } from './renderer.js'
import { track, rowKeys } from './input.js'

export const Grouped = createContext<false | true | 'shared'>(false)
const rest = (position: number) => ({ position, velocity: 0 })
const axes = ['x', 'y', 'sx', 'sy', 'light'] as const
const target = 'button,.pg-card-target'
const inactive = (node: HTMLElement) => node.matches(':disabled,[aria-disabled="true"]')
function cell(button: HTMLElement) {
  const face = button.querySelector<HTMLElement>(':scope > [data-pg-face]')!
  const box = {
    x: button.offsetLeft,
    y: button.offsetTop,
    width: button.offsetWidth,
    height: button.offsetHeight,
  }
  return {
    button,
    face,
    box,
    surface: face.matches('.pg-card') ? face : face.querySelector<HTMLElement>('.pg-button-surface'),
    state: { x: rest(0), y: rest(0), sx: rest(1), sy: rest(1), light: rest(0) },
    goal: buttonResponse(box, null),
  }
}

export function Group({
  label,
  children,
  scene,
  settings,
  gap,
  direction = 'row',
  attract = false,
}: GlassGroupOptions & {
  children: ReactNode
  scene?: SceneRenderer
  settings?: Optics
  attract?: boolean
}) {
  const repaint = scene?.repaint
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    if (!scene || !settings || !canvas.current) return
    return scene.add({ canvas: canvas.current, settings, radius: 999, group: true })
  }, [scene, settings])
  const ref = useRef<HTMLDivElement>(null)
  // A reorder can change the shapes without resizing the outer canvas.
  useLayoutEffect(() => {
    if (canvas.current && ref.current) repaint?.(ref.current)
  }, [children, direction, gap, repaint])
  useLayoutEffect(() => {
    const row = ref.current!
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    let cells: ReturnType<typeof cell>[] = []
    let source: (typeof cells)[number] | undefined
    let x = 0,
      y = 0,
      last = 0,
      frame = 0,
      pressed = false
    const paint = (time: number) => {
      frame = 0
      const dt = last ? Math.min(0.033, (time - last) / 1000) : 1 / 60
      last = time
      let again = false
      for (const { face, surface, state, goal } of cells) {
        let changed = false,
          moving = false
        for (const key of axes) {
          if (state[key].position === goal[key] && !state[key].velocity) continue
          changed = true
          const next = media.matches ? rest(goal[key]) : spring(state[key], goal[key], dt, 480, 32)
          state[key] =
            Math.abs(next.position - goal[key]) < 0.0005 && Math.abs(next.velocity) < 0.01
              ? rest(goal[key])
              : next
          if (state[key].position !== goal[key] || state[key].velocity) moving = true
        }
        if (!changed) continue
        if (moving) again = true
        face.style.transform =
          state.light.position === 0 && !moving
            ? ''
            : `translate(${state.x.position}px,${state.y.position}px) scale(${state.sx.position},${state.sy.position})`
        face.style.setProperty('--pg-contact', String(state.light.position))
        if (!canvas.current && surface) repaint?.(surface)
      }
      if (canvas.current) repaint?.(row)
      if (again) frame = requestAnimationFrame(paint)
      else last = 0
    }
    const aim = (contact: ButtonContact | null) => {
      for (const item of cells)
        item.goal = buttonResponse(item.box, inactive(item.button) ? null : contact, attract)
      if (!frame) frame = requestAnimationFrame(paint)
    }
    function release() {
      pressed = false
      source = undefined
      aim(null)
    }
    function begin(button: Element | null, down: boolean, px?: number, py?: number) {
      const buttons = Array.from(row.querySelectorAll<HTMLElement>(':scope > :has(> [data-pg-face])'))
      cells = buttons.map((button) => {
        const item = cell(button)
        item.state = cells.find((c) => c.button === button)?.state ?? item.state
        return item
      })
      source = cells.find((c) => c.button === button && !inactive(c.button))
      if (!source) return release()
      const box = source.button.getBoundingClientRect()
      pressed = down
      x = down && px != null ? px : box.x + box.width / 2
      y = down && py != null ? py : box.y + box.height / 2
      aim({ source: source.box, dx: (px ?? x) - x, dy: (py ?? y) - y, pressed })
      // A quick tap also nudges the adjacent faces before the spring returns.
      if (down)
        for (const item of cells) {
          if (inactive(item.button)) continue
          for (const axis of axes) {
            const point = item.state[axis]
            point.velocity = (item.goal[axis] - point.position) * 18
          }
        }
    }
    const stop = track(row, (e) => {
      if (!e || media.matches) return release()
      if (!pressed && e.type !== 'pointerdown' && e.pointerType !== 'mouse') return
      const button = (e.target as Element).closest(target)
      if (e.type === 'pointerdown' || (!pressed && button !== source?.button))
        return begin(button, e.type === 'pointerdown', e.clientX, e.clientY)
      if (source) aim({ source: source.box, dx: e.clientX - x, dy: e.clientY - y, pressed })
    })
    function key(e: KeyboardEvent) {
      if (media.matches || e.repeat || (e.key !== ' ' && e.key !== 'Enter')) return
      if (e.type === 'keydown') begin(e.target as Element, true)
      else release()
    }
    const blur = (e: FocusEvent) => {
      if (e.target === source?.button) release()
    }
    // A touchscreen can capture the pointer implicitly. Reject a release outside
    // the original button even when the browser targets the click at that button.
    function click(e: MouseEvent) {
      if (!e.detail || !(e.target instanceof Element)) return
      const box = e.target.closest(target)?.getBoundingClientRect()
      if (
        box &&
        (e.clientX < box.left - 1 ||
          e.clientX > box.right + 1 ||
          e.clientY < box.top - 1 ||
          e.clientY > box.bottom + 1)
      ) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    row.addEventListener('click', click, true)
    row.addEventListener('keydown', rowKeys)
    row.addEventListener('keydown', key)
    row.addEventListener('keyup', key)
    row.addEventListener('focusout', blur)
    media.addEventListener('change', release)
    return () => {
      stop()
      cancelAnimationFrame(frame)
      row.removeEventListener('click', click, true)
      row.removeEventListener('keydown', rowKeys)
      row.removeEventListener('keydown', key)
      row.removeEventListener('keyup', key)
      row.removeEventListener('focusout', blur)
      media.removeEventListener('change', release)
    }
  }, [repaint, attract])
  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      className="pg-group"
      data-direction={direction}
      style={{ gap, flexDirection: direction }}
    >
      {settings && (
        <canvas
          ref={canvas}
          aria-hidden
          style={{
            inset: -groupInset,
            width: `calc(100% + ${2 * groupInset}px)`,
            height: `calc(100% + ${2 * groupInset}px)`,
          }}
        />
      )}
      <Grouped.Provider value={settings ? 'shared' : true}>{children}</Grouped.Provider>
    </div>
  )
}
