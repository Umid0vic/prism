import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowRight, RotateCcw, X, Boxes } from 'lucide-react'
import { spring } from '@prism-glass/core'
import { Glass, IconButton, Slider, Switch, useInvalidateGlass, type Optics } from '@prism-glass/react'
import { GlassLink, ScenePicker, type Landscape } from './surfaces'
import { showcase } from './demo'
import { sliders } from './playground'

export function PrismMark() {
  return (
    <svg viewBox="0 0 64 58" fill="currentColor" aria-hidden="true">
      <path d="M29.1 3.4a3.3 3.3 0 0 1 5.8 0L63 53a2.1 2.1 0 0 1-1.8 3.1h-10L26.4 8.2z" />
      <path d="M23.7 13 45.9 56H34.3L17.6 23.8zM14.8 28.7 29 56H3a2.1 2.1 0 0 1-1.8-3.1z" />
    </svg>
  )
}
function Hint() {
  return (
    <svg
      className="drag-hint"
      viewBox="0 0 133 84"
      fill="none"
      stroke="currentColor"
      aria-hidden
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g strokeWidth="2.1" transform="rotate(-9 30 30)">
        <path d="M10 31 16 8M9 10Q25 1 27 12T7 32M27 32l5-14-2 10q5-11 11-9M51 20c-5-7-15 9-11 11 3 2 9-7 12-13q-8 22 3 9M65 19c-6-4-13 11-10 12q4 2 12-13c-5 23-10 32-16 29-8-4 18-21 21-22M80 18l-5 14q15-24 10-1 16-23 11-5-2 9 5 1M102 25q9-2 8-7c-5-4-14 16-4 13 3-1 5-2 8-5" />
      </g>
      <path d="M49 49c2 19 29 32 71 15m-14-6 15 6-10 12" strokeWidth="2.2" />
    </svg>
  )
}
export const heroOptics = {
  ...showcase,
  refraction: 0.92,
  dispersion: 0.18,
  blur: 2.6,
  depth: 0.79,
  magnification: 0.09,
  adaptive: false,
}
function Crystal() {
  const ref = useRef<HTMLDivElement>(null)
  const [moved, setMoved] = useState(false)
  const [motion] = useState(() => ({
    frame: 0,
    last: 0,
    x: { position: 0, velocity: 0 },
    y: { position: 0, velocity: 0 },
    angle: { position: 10, velocity: 0 },
    a: 10,
    tx: 0,
    ty: 0,
    held: false,
    startX: 0,
    startY: 0,
  }))
  const invalidate = useInvalidateGlass()
  useEffect(() => () => cancelAnimationFrame(motion.frame), [motion])
  const m = motion
  function draw(now: number) {
    const dt = (now - m.last) / 1000
    m.last = now
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    for (const axis of ['x', 'y', 'angle'] as const) {
      const target = axis === 'x' ? m.tx : axis === 'y' ? m.ty : m.a
      m[axis] = reduced
        ? { position: target, velocity: 0 }
        : spring(m[axis], target, dt, m.held ? 710 : 235, m.held ? 42 : 19)
    }
    if (!ref.current) return
    ref.current.style.translate = m.x.position + 'px ' + m.y.position + 'px'
    ref.current.dataset.tilt = String(m.angle.position)
    ref.current.style.rotate = m.angle.position + 'deg'
    invalidate?.()
    if (m.x.position !== m.tx || m.y.position !== m.ty || m.angle.position !== m.a)
      m.frame = requestAnimationFrame(draw)
    else m.frame = 0
  }
  const move = (x: number, y: number, angle: number) => {
    if (!ref.current) return
    const parent = ref.current.parentElement!
    const bounds = parent.getBoundingClientRect()
    const left = ref.current.offsetLeft + ref.current.offsetWidth * 0.5,
      top = ref.current.offsetTop + ref.current.offsetHeight * 0.5
    const pad = ref.current.offsetWidth * 0.54
    m.tx = Math.max(pad - left, Math.min(bounds.width - left - pad, x))
    m.ty = Math.max(pad - top, Math.min(bounds.height - top - pad, y))
    m.a = angle
    if (!m.frame) {
      m.last = performance.now()
      m.frame = requestAnimationFrame(draw)
    }
  }
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button || !e.isPrimary) return
    m.held = true
    m.startX = e.clientX - m.x.position
    m.startY = e.clientY - m.y.position
    setMoved(true)
    e.currentTarget.setPointerCapture(e.pointerId)
    move(m.x.position, m.y.position, -4)
  }
  function reset() {
    m.held = false
    move(0, 0, 10)
  }
  return (
    <>
      <Glass
        ref={ref}
        radius={58}
        className="crystal"
        data-prism="Crystal"
        tilt={10}
        tabIndex={0}
        role="button"
        aria-label="Drag the glass prism or use the arrow keys. Release to reset."
        onPointerDown={down}
        onPointerMove={(e) => {
          if (m.held && e.isPrimary)
            move(
              e.clientX - m.startX,
              e.clientY - m.startY,
              Math.max(-18, Math.min(18, (e.clientX - m.startX) * 0.065)),
            )
        }}
        onLostPointerCapture={reset}
        onBlur={reset}
        onKeyDown={(e) => {
          const step: Record<string, [number, number]> = {
            ArrowLeft: [-32, 0],
            ArrowRight: [32, 0],
            ArrowUp: [0, -24],
            ArrowDown: [0, 24],
            Enter: [-48, -18],
            ' ': [-48, -18],
          }
          const d = step[e.key]
          if (d) {
            e.preventDefault()
            setMoved(true)
            move(m.tx + d[0], m.ty + d[1], -9)
          }
        }}
        onKeyUp={reset}
      >
        <PrismMark />
      </Glass>
      {!moved && <Hint />}
    </>
  )
}
export function Tune({ settings, set }: { settings: Optics; set: (o: Optics) => void }) {
  return (
    <div className="tune">
      {sliders.map(([key, label]) => {
        const blur = key === 'blur',
          n = Math.round((settings[key] ?? heroOptics[key]) * (blur ? 1 : 100))
        return (
          <label key={key}>
            <span>
              {label}{' '}
              <output>
                {n}
                {blur ? ' px' : '%'}
              </output>
            </span>
            <Slider
              label={label}
              value={n}
              max={blur ? 32 : 100}
              onChange={(v) => set({ ...settings, [key]: blur ? v : v / 100 })}
            />
          </label>
        )
      })}
      <div className="adaptive">
        Adaptive contrast
        <Switch
          label="Adaptive contrast"
          checked={settings.adaptive}
          onChange={(adaptive) => set({ ...settings, adaptive })}
        />
      </div>
    </div>
  )
}
export function Hero({
  scene,
  choose,
  settings,
  set,
}: {
  scene: Landscape
  choose: (s: Landscape) => void
  settings: Optics
  set: (o: Optics) => void
}) {
  const [tuning, toggle] = useState(false)
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') toggle(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [])
  return (
    <div className="hero">
      <section className="intro">
        <h1>Liquid Glass</h1>
        <p>Light-bending UI components for React and React&nbsp;Native, powered by WebGL and Skia.</p>
        <div className="hero-links">
          <GlassLink to="/docs" className="action-dark">
            Get started <ArrowRight size={18} />
          </GlassLink>
          <GlassLink to="/playground">
            <Boxes size={18} /> Playground
          </GlassLink>
        </div>
      </section>
      <Crystal />
      <ScenePicker {...{ scene, choose, tuning }} toggle={() => toggle(!tuning)} />
      {tuning && (
        <Glass
          role="region"
          aria-label="Site glass"
          className="hero-controls"
          radius={31}
          data-prism="Tune"
        >
          <div className="tune-title">
            Site optics
            <IconButton title="Reset optics" aria-label="Reset optics" onClick={() => set(heroOptics)}>
              <RotateCcw size={16} />
            </IconButton>
            <IconButton aria-label="Close optics" onClick={() => toggle(false)}>
              <X size={17} />
            </IconButton>
          </div>
          <Tune settings={settings} set={set} />
        </Glass>
      )}
    </div>
  )
}
