export { fragment, sksl, vertex } from './shader.js'

/** Unitless strengths are normalized to [0,1]. Blur is in logical pixels. */
export interface Optics {
  refraction: number
  dispersion: number
  blur: number
  specular: number
  /** Relative width of the curved shoulder, 0 to 1. */
  depth?: number
  /** Center zoom, 0 (flat face) to 1 (2x at full refraction). */
  magnification?: number
  adaptive: boolean
}
export const defaults: Readonly<Required<Optics>> = Object.freeze({
  refraction: 0.72,
  dispersion: 0.24,
  blur: 8,
  specular: 0.8,
  depth: 0.62,
  magnification: 0.08,
  adaptive: true,
})
export function clamp(n: number, max = 1) {
  return Math.min(max, Math.max(0, Number.isFinite(n) ? n : 0))
}
export function optics(o: Partial<Optics> = {}): Optics {
  return {
    depth: clamp(o.depth ?? defaults.depth),
    magnification: clamp(o.magnification ?? defaults.magnification),
    refraction: clamp(o.refraction ?? defaults.refraction),
    dispersion: clamp(o.dispersion ?? defaults.dispersion),
    blur: clamp(o.blur ?? defaults.blur, 32),
    specular: clamp(o.specular ?? defaults.specular),
    adaptive: o.adaptive ?? defaults.adaptive,
  }
}
export type Size = { width: number; height: number }
export type Rect = Size & { x: number; y: number }
/** CSS object-fit: cover with a centered focal point. */
export function cover(source: Size, target: Size): Rect {
  const scale = Math.max(target.width / source.width, target.height / source.height)
  const width = source.width * scale,
    height = source.height * scale
  return { x: (target.width - width) / 2, y: (target.height - height) / 2, width, height }
}
export function uniforms(
  box: Rect,
  image: Rect,
  radius: number,
  settings: Optics,
  light: readonly [number, number],
  rotation = 0,
  contact = 0,
) {
  return {
    extent: [box.width, box.height],
    origin: [box.x - image.x, box.y - image.y],
    span: [image.width, image.height],
    lamp: [light[0], light[1]],
    axis: [Math.cos(rotation), Math.sin(rotation)],
    corner: clamp(radius, Math.min(box.width, box.height) * 0.5),
    strength: settings.refraction,
    splitRGB: settings.dispersion,
    haze: settings.blur,
    shine: settings.specular,
    automatic: Number(settings.adaptive),
    depth: clamp(settings.depth ?? defaults.depth),
    zoom: clamp(settings.magnification ?? defaults.magnification),
    contact: clamp(contact),
  }
}
export interface SpringState {
  position: number
  velocity: number
}
/** Damped oscillator, integrated in bounded semi-implicit steps. */
export function spring(
  state: SpringState,
  target: number,
  seconds: number,
  stiffness = 380,
  damping = 26,
): SpringState {
  let { position, velocity } = state
  let remaining = clamp(seconds, 0.1)
  while (remaining > 0) {
    const dt = Math.min(remaining, 1 / 120)
    velocity += ((target - position) * stiffness - velocity * damping) * dt
    position += velocity * dt
    remaining -= dt
  }
  return Math.abs(target - position) < 0.0001 && Math.abs(velocity) < 0.001
    ? { position: target, velocity: 0 }
    : { position, velocity }
}

export type Material = 'regular' | 'clear'
export function materialOptics(base: Optics, material: Material = 'regular', custom?: Partial<Optics>) {
  return optics({ ...base, ...(material === 'clear' && { blur: 1.5, adaptive: false }), ...custom })
}

export type ButtonVariant = 'glass' | 'prominent' | 'plain' | 'destructive'
export interface RangeOptions {
  min?: number
  max?: number
  step?: number
}
export interface Action {
  label: string
  onPress: () => void
  destructive?: boolean
  disabled?: boolean
}

/** Keep pointer, stepper, and accessibility increments on the same grid. */
export function range(value: number, { min = 0, max = 100, step = 1 }: RangeOptions = {}) {
  const span = Math.max(0, max - min)
  const stride = Number.isFinite(step) && step > 0 ? step : 1
  const last = Math.floor(span / stride + 1e-10)
  const at = (index: number) => {
    const next = min + clamp(Math.round(index), last) * stride
    return Math.abs(next) < stride * 1e-12 ? 0 : Number(next.toPrecision(14))
  }
  const index = clamp(Math.round((value - min) / stride), last)
  const current = at(index)
  return {
    min,
    max: at(last),
    step: stride,
    current,
    fraction: span ? clamp((current - min) / span) : 0,
    previous: at(index - 1),
    next: at(index + 1),
    fromFraction: (fraction: number) => at((clamp(fraction) * span) / stride),
  }
}
export { leadingEdge, trailingEdge, liquidShape } from './liquid.js'
