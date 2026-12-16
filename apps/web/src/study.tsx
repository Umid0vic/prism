import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Move, Aperture, Disc3, Sun, Blend, Check } from 'lucide-react'
import { Glass, GlassScene, SegmentedControl, useInvalidateGlass } from '@prism-glass/react'
import { spring } from '@prism-glass/core'
import { Player } from './music'
import { backgrounds } from './catalog'
import './study.css'

const modes = [
  ['Blur', Blend, 'Scattering softens the boundary across the whole surface.'],
  ['Refraction', Aperture, 'The same backdrop bends back on itself at the edge.'],
  ['Glass', Sun, 'Reflections and moving highlights trace the curved rim.'],
  ['Player', Disc3, 'Contrast adapts beneath the controls while the edges stay clear.'],
] as const
type Mode = (typeof modes)[number][0]
const choices = ['horizon', 'grid', 'alps', 'dusk', 'surf'] as const
type Scene = (typeof choices)[number]
const clear = {
  refraction: 0.92,
  magnification: 0,
  depth: 0.88,
  blur: 0,
  dispersion: 0.08,
  specular: 1,
  adaptive: false,
}
const player = {
  refraction: 0.92,
  magnification: 0.03,
  depth: 0.92,
  blur: 4,
  dispersion: 0.16,
  specular: 1,
  adaptive: true,
}
const zero = () => ({ position: 0, velocity: 0 })
function Lens({ mode }: { mode: Mode }) {
  const ref = useRef<HTMLDivElement>(null)
  const invalidate = useInvalidateGlass()
  const [m] = useState(() => ({
    x: zero(),
    y: zero(),
    flex: zero(),
    tx: 0,
    ty: 0,
    hold: false,
    startX: 0,
    startY: 0,
    last: 0,
    frame: 0,
  }))
  useEffect(() => () => cancelAnimationFrame(m.frame), [m])
  function draw(now: number) {
    const el = ref.current
    if (!el) return
    const dt = (now - m.last) / 1000
    m.last = now
    const snap = matchMedia('(prefers-reduced-motion: reduce)').matches
    const target = m.hold && !snap ? 1 : 0
    for (const key of ['x', 'y', 'flex'] as const) {
      const to = key === 'flex' ? target : key === 'x' ? m.tx : m.ty
      m[key] = snap
        ? { position: to, velocity: 0 }
        : spring(m[key], to, dt, m.hold ? 760 : 165, m.hold ? 44 : 17)
    }
    const stretch = Math.tanh((Math.abs(m.x.velocity) - Math.abs(m.y.velocity)) / 1150) * 0.1
    el.style.translate = m.x.position + 'px ' + m.y.position + 'px'
    el.style.scale =
      1 + 0.025 * m.flex.position + stretch + ' ' + (1 + 0.045 * m.flex.position - stretch * 0.84)
    invalidate?.()
    if (m.x.position !== m.tx || m.y.position !== m.ty || m.flex.position !== target)
      m.frame = requestAnimationFrame(draw)
    else m.frame = 0
  }
  function move(x: number, y: number) {
    const el = ref.current!,
      outer = el.parentElement!
    const limit = (v: number, range: number) => Math.sign(v) * Math.min(Math.abs(v), Math.max(0, range))
    m.tx = limit(x, (outer.clientWidth - el.offsetWidth) * 0.5 - 4)
    m.ty = limit(y, (outer.clientHeight - el.offsetHeight) * 0.5 - 6)
    if (!m.frame) {
      m.last = performance.now()
      m.frame = requestAnimationFrame(draw)
    }
  }
  function release() {
    m.hold = false
    move(0, 0)
  }
  const playing = mode === 'Player'
  // Animate the actual geometry: the lens is reprojected into the scene
  // on every resize, and the foreground content keeps its intrinsic size.
  const previous = useRef<{ w: number; h: number; r: number }>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    const read = () => ({
      w: el.offsetWidth,
      h: el.offsetHeight,
      r: Math.min(
        el.offsetHeight / 2,
        el.offsetWidth / 2,
        parseFloat(getComputedStyle(el).borderTopLeftRadius),
      ),
    })
    const from = previous.current
    const to = read()
    let animation: Animation | undefined
    if (from && !matchMedia('(prefers-reduced-motion: reduce)').matches && el.animate) {
      let step = zero()
      const frames = Array.from({ length: 41 }, () => {
        const blend = (a: number, b: number) => a + (b - a) * step.position + 'px'
        const key = {
          width: blend(from.w, to.w),
          height: blend(from.h, to.h),
          borderRadius: blend(from.r, to.r),
        }
        step = spring(step, 1, 1 / 60, 310, 25)
        return key
      })
      animation = el.animate(frames, { duration: 665 })
    }
    return () => {
      previous.current = read()
      animation?.cancel()
    }
  }, [playing])
  return (
    <Glass
      ref={ref}
      radius={playing ? 56 : 999}
      mode={mode === 'Blur' ? 'blur' : 'liquid'}
      className={'study-lens' + (playing ? ' study-player' : '')}
      optics={
        mode === 'Blur'
          ? { blur: 26 }
          : mode === 'Refraction'
            ? { ...clear, dispersion: 0, specular: 0 }
            : playing
              ? player
              : clear
      }
      role="group"
      tabIndex={0}
      aria-label="Movable lens. Drag or use arrow keys and release to recenter."
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button || (e.target as Element).closest('button,input')) return
        e.currentTarget.setPointerCapture(e.pointerId)
        m.hold = true
        m.startX = e.clientX - m.x.position
        m.startY = e.clientY - m.y.position
        move(m.x.position, m.y.position)
      }}
      onPointerMove={(e) => {
        if (m.hold && e.isPrimary) move(e.clientX - m.startX, e.clientY - m.startY)
      }}
      onLostPointerCapture={release}
      onBlur={release}
      onKeyDown={(e) => {
        if (e.currentTarget !== e.target || !e.key.startsWith('Arrow')) return
        e.preventDefault()
        m.hold = true
        move(
          m.tx + (e.key === 'ArrowRight' ? 48 : e.key === 'ArrowLeft' ? -48 : 0),
          m.ty + (e.key === 'ArrowDown' ? 36 : e.key === 'ArrowUp' ? -36 : 0),
        )
      }}
      onKeyUp={(e) => {
        if (e.key.startsWith('Arrow')) release()
      }}
    >
      {playing && (
        <>
          <div className="grip" />
          <Player />
        </>
      )}
    </Glass>
  )
}

function LayerPicker({ value, select }: { value: Mode; select: (m: Mode) => void }) {
  return (
    <div data-prism="LayerPicker">
      <SegmentedControl
        className="study-modes"
        label="Optical layers"
        items={modes.map(([label, Icon]) => ({ label, value: label, icon: <Icon size={17} /> }))}
        value={value}
        onChange={select}
      />
    </div>
  )
}
export function LensStudy() {
  const [mode, select] = useState<Mode>('Glass')
  const [scene, choose] = useState<Scene>('horizon')
  return (
    <GlassScene src={backgrounds[scene]} local className="study" data-scene={scene}>
      <div className="study-top">
        <div>
          <h1>Lens study</h1>
          <p>
            <Move size={16} /> Drag the glass across the scene
          </p>
        </div>
        <div className="study-choices" role="group" aria-label="Background">
          {choices.map((bg) => (
            <button
              type="button"
              key={bg}
              title={bg}
              aria-label={bg}
              aria-pressed={bg === scene}
              onClick={() => choose(bg)}
              style={{ backgroundImage: 'url(' + backgrounds[bg] + ')' }}
            >
              {scene === bg && <Check size={17} />}
            </button>
          ))}
        </div>
      </div>
      <Lens mode={mode} />
      <div className="study-tools">
        <LayerPicker value={mode} select={select} />
        <p aria-live="polite">
          <span className="study-detail">{modes.find(([name]) => name === mode)![2]}</span>
          <span className="study-fallback">
            Showing fallback glass. The full lens needs WebGL 2 and transparency enabled.
          </span>
        </p>
      </div>
    </GlassScene>
  )
}
