export {
  groupUniforms,
  groupInset,
  groupLimit,
  canShareGlass,
  type GlassFace,
  type GlassGroupOptions,
} from './group.js'
export { fragment, prefilteredSksl, sksl, groupSksl, vertex } from './shader.js'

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
/** Exact critical damping for the liquid springs. Other springs use bounded steps. */
export function spring(
  state: SpringState,
  target: number,
  seconds: number,
  stiffness = 380,
  damping = 26,
): SpringState {
  let { position, velocity } = state
  if (damping > 0 && damping * damping === 4 * stiffness) {
    // x(t) = (a + bt) exp(-omega t). Preserve both initial conditions
    // when the destination or stiffness changes during a gesture.
    const t = Math.max(0, seconds)
    const omega = damping / 2
    const a = position - target
    const b = velocity + omega * a
    const decay = Math.exp(-omega * t)
    position = target + (a + b * t) * decay
    velocity = (velocity - omega * b * t) * decay
    seconds = 0
  }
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
export {
  leadingEdge,
  trailingEdge,
  scrubSpring,
  scrubTrail,
  liftSpring,
  scrubTarget,
  itemAttraction,
  liquidShape,
} from './liquid.js'

export type PanelKind = 'dialog' | 'sheet' | 'alert' | 'popover' | 'menu' | 'actions'

/** Use the same corner of the source and panel. Flip toward the larger free space. */
export function panelFrame(kind: PanelKind, view: Rect, size: Size, source?: Rect) {
  const { width, height } = size
  const bottom = kind === 'sheet' || (kind === 'actions' && !source)
  const anchored = !!source && (kind === 'menu' || kind === 'popover' || kind === 'actions')
  const midX = view.x + view.width / 2
  const midY = view.y + view.height / 2
  let x = midX - width / 2
  let y = bottom ? view.y + view.height - height : midY - height / 2
  let pointer: 'top' | 'bottom' | undefined
  if (anchored) {
    x = source.x + (source.x + source.width / 2 > midX ? source.width - width : 0)
    y = source.y + (source.y + source.height / 2 > midY ? source.height - height : 0)
    if (Math.abs(source.x + source.width / 2 - midX) < width / 4)
      x = source.x + (source.width - width) / 2
    if (kind !== 'menu') {
      x = source.x + (source.width - width) / 2
      const above = source.y - view.y
      const below = view.y + view.height - source.y - source.height
      if (above >= height + 13) {
        y = source.y - height - 13
        pointer = 'bottom'
      } else if (below >= height + 13) {
        y = source.y + source.height + 13
        pointer = 'top'
      }
    }
  }
  x = view.x + clamp(x - view.x, Math.max(0, view.width - width))
  y = view.y + clamp(y - view.y, Math.max(0, view.height - height))
  return {
    x,
    y,
    anchored,
    pointer,
    tip: source ? Math.max(32, clamp(source.x + source.width / 2 - x, width - 32)) : width / 2,
    dx: source ? source.x + source.width / 2 - x - width / 2 : 0,
    dy: source ? source.y + source.height / 2 - y - height / 2 : bottom ? height + 48 : 0,
    sx: source ? clamp(source.width / width) : bottom ? 1 : 0.86,
    sy: source ? clamp(source.height / height) : bottom ? 1 : 0.86,
  }
}

export type ButtonContact = {
  source: Rect
  dx: number
  dy: number
  pressed: boolean
}

// Work in the group's original layout. Visual offsets never feed back into hit tests.
export function buttonResponse(cell: Rect, touch: ButtonContact | null, attract = false) {
  'worklet'
  if (!touch) return { x: 0, y: 0, sx: 1, sy: 1, light: 0 }
  const { source, dx, dy, pressed } = touch
  const x = cell.x + (cell.width - source.width) / 2 - source.x
  const y = cell.y + (cell.height - source.height) / 2 - source.y
  const power = pressed ? 1 : 0.32
  const pull = Math.tanh(dx / 42)
  const rise = Math.tanh(dy / 38)
  if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) {
    // Cap growth in points, so large cards stay inside the padded canvas.
    const stretch = Math.abs(pull) - Math.abs(rise)
    const lift = pressed ? 0.235 : 0.035
    const limit = attract ? 24 : 68
    return {
      x: (attract ? 9 : 11) * power * pull,
      y: power * ((attract ? 9 : 8) * rise - (pressed ? 0 : 2)),
      sx: 1 + (lift + 0.06 * power * stretch) * Math.min(1, limit / Math.max(1, cell.width)),
      sy: 1 + (lift - 0.06 * power * stretch) * Math.min(1, limit / Math.max(1, cell.height)),
      light: power,
    }
  }
  // Measure separation along the facing edges, including unequal-sized cards.
  const horizontal = Math.abs(x) > Math.abs(y)
  const side = Math.sign(horizontal ? x : y)
  const gap = Math.max(
    0,
    Math.abs(x) - (cell.width + source.width) / 2,
    Math.abs(y) - (cell.height + source.height) / 2,
  )
  const reach = Math.max(0, 1 - gap / (attract ? 88 : 130))
  const proximity = reach * reach * power
  if (attract) {
    // Surface tension draws neighbors together. Yield to a deep pull so
    // labels never collide, and break contact when dragged apart.
    const toward = side * (horizontal ? pull : rise)
    const tension = proximity * Math.max(0, 1 + Math.min(0, toward) * 1.4)
    const offset = side * tension * (7 * Math.max(0, toward) ** 2 - 2)
    const bulge = tension * 1.2
    return {
      x: horizontal ? offset : tension * pull * 2,
      y: horizontal ? tension * rise * 2 : offset,
      sx: 1 + (horizontal ? bulge : -bulge / 2) / Math.max(1, cell.width),
      sy: 1 + (horizontal ? -bulge / 2 : bulge) / Math.max(1, cell.height),
      light: tension * (0.4 + 0.2 * Math.max(0, toward)),
    }
  }
  const approach = Math.max(0, side * pull)
  const push = proximity * (3 + 11 * approach)
  return {
    x: side * push,
    y: proximity * (2 * rise - 0.6),
    sx: 1 - push * 0.003,
    sy: 1 + push * 0.0015,
    light: proximity * (0.32 + approach * 0.5),
  }
}

// Travel measures the distance between the two top edges. Positive lift is up.
export function sheetMetrics(width: number, height: number, top: number) {
  const large = Math.max(1, height - top)
  const travel = Math.max(1, large - Math.max(170, height * 0.525))
  return { width: Math.min(550, width), large, travel, inset: Math.min(8, width / 24) }
}
// A form has one rest position. Keep the same lift and drag coordinates
// as an expandable sheet, with zero travel between detents.
export function formMetrics(width: number, height: number, top: number) {
  const compact = width < 600 || (width < 960 && height < 500)
  const large = Math.max(1, compact ? height - top : Math.min(620, height - 2 * top))
  return {
    width: compact ? width : Math.min(540, width - 48),
    large,
    travel: 0,
    inset: compact ? 0 : (height - large) / 2,
  }
}

export type SheetMetrics = ReturnType<typeof sheetMetrics>

// The reference form moved 160 points during a 170-point pull. Reserve the
// first 10 for touch recognition. A grab during a return starts at the face.
export function sheetLift(metrics: SheetMetrics, start: number, dy: number, touch: boolean) {
  'worklet'
  const slop = touch && !metrics.travel && !start ? 10 : 0
  return Math.min(metrics.travel, start - dy + slop)
}

export function sheetGeometry(metrics: SheetMetrics, lift: number) {
  'worklet'
  const { width, large, travel, inset } = metrics
  if (!travel) return { width, height: large, bottom: inset + lift, opacity: 1 }
  const rise = Math.min(travel, Math.max(0, lift))
  const fraction = rise / travel
  const margin = inset * (1 - fraction)
  return {
    width: width - 2 * margin,
    height: large - travel + rise - margin,
    bottom: margin + Math.min(0, lift),
    opacity: Math.min(1, fraction * 1.45),
  }
}

// A reversal near the middle can change the destination. A quick flick from
// large must cross medium before it can dismiss the whole panel.
export function sheetTarget(lift: number, velocity: number, metrics: SheetMetrics) {
  'worklet'
  const projected = lift + Math.min(180, Math.max(-180, velocity * 0.16))
  if (!metrics.travel) return lift < -12 && projected <= -Math.min(300, metrics.large * 0.4) ? -1 : 0
  const threshold = Math.min(96, (metrics.large - metrics.travel) * 0.3)
  if (lift < -12 && projected <= -threshold) return -1
  return projected >= metrics.travel / 2 ? 1 : 0
}
export { contactPose, panelMotion, sampleTrack } from './motion.js'
