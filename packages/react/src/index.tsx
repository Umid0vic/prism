'use client'
import {
  Children,
  isValidElement,
  Fragment,
  useLayoutEffect,
  useImperativeHandle,
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useMemo,
  type CSSProperties,
  type ComponentProps,
  type ReactNode,
} from 'react'
import { usePanel, navigateMenu } from './overlay.js'
export { useOverlay } from './overlay.js'
import type { RefObject } from 'react'
import type { PanelKind } from '@prism-glass/core'
import { createPortal } from 'react-dom'
import {
  defaults,
  groupLimit,
  canShareGlass,
  type GlassGroupOptions,
  optics,
  materialOptics,
  type Material,
  type Optics,
  clamp,
  range,
  type RangeOptions,
  type Action,
  type ButtonVariant,
} from '@prism-glass/core'
import { Group, Grouped } from './group.js'
import { useThumb } from './switch.js'
import { useContact } from './contact.js'
import { track } from './input.js'
import { useLiquid } from './liquid.js'
export { useTextHighlight } from './liquid.js'
import { SceneRenderer } from './renderer.js'
export {
  defaults,
  type Optics,
  type Material,
  type ButtonVariant,
  type Action,
} from '@prism-glass/core'

export type GlassOptions = {
  material?: Material
  optics?: Partial<Optics>
  radius?: number
  mode?: 'liquid' | 'blur' | 'solid'
}
type Div = ComponentProps<'div'>
export type SurfaceProps = Div & GlassOptions & { sampleAt?: [number, number]; tilt?: number }
const Context = createContext<{ scene?: SceneRenderer; settings: Optics; inside?: boolean }>({
  settings: optics(),
})

export function GlassScene({
  src,
  local = false,
  optics: config,
  style,
  children,
  ...rest
}: Div & { src: string; optics?: Partial<Optics>; local?: boolean }) {
  const image = useRef<HTMLImageElement>(null)
  const [blocked, setBlocked] = useState<string>()
  const [scene] = useState(() => new SceneRenderer())
  const cors = blocked !== src
  useEffect(() => (cors ? scene.connect(image.current!, local) : undefined), [scene, src, cors, local])
  return (
    <Context.Provider value={{ scene, settings: optics(config) }}>
      <div {...rest} data-pg-scene="" style={{ isolation: 'isolate', position: 'relative', ...style }}>
        <img
          key={src + cors}
          ref={image}
          alt=""
          draggable={false}
          crossOrigin={cors ? 'anonymous' : undefined}
          onError={() => setBlocked(src)}
          src={src}
          className="pg-scene"
          loading={local ? 'lazy' : 'eager'}
          style={local ? { position: 'absolute' } : undefined}
        />
        {children}
      </div>
    </Context.Provider>
  )
}
export function useInvalidateGlass() {
  return useContext(Context).scene?.invalidate
}

// Chromium supports local SVG filters in backdrop-filter. Encode the two
// components of the inward ray in R and G around the neutral value of .5.
function DomLens({ radius, config }: { radius: number; config: Optics }) {
  const id = 'pg' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const ref = useRef<SVGSVGElement>(null)
  const [map, setMap] = useState<{ src: string; scale: number; width: number; height: number }>()
  useEffect(() => {
    const parent = ref.current?.parentElement
    if (!parent) return
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const solid = matchMedia(
      '(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)',
    )
    // A decorative, pointer-transparent surface can share the input of its control.
    const host = parent.closest('[data-pg-host], button, a') ?? parent
    const reset = () => {
      parent.style.removeProperty('--pg-x')
      parent.style.removeProperty('--pg-y')
    }
    const untrack = track(host, (e) => {
      if (!e || media.matches || solid.matches) return reset()
      const box = parent.getBoundingClientRect()
      parent.style.setProperty('--pg-x', e.clientX - box.x + 'px')
      parent.style.setProperty('--pg-y', e.clientY - box.y + 'px')
    })
    media.addEventListener('change', reset)
    const stop = () => {
      media.removeEventListener('change', reset)
      untrack()
      reset()
    }
    // Avoid a CPU displacement map rebuild on each drag frame.
    if (parent.parentElement?.hasAttribute('data-expandable')) return stop
    // The headless Chromium shell does not always expose window.chrome.
    if (
      !/Chrom(e|ium)\//.test(navigator.userAgent) ||
      typeof ResizeObserver === 'undefined' ||
      !CSS.supports('backdrop-filter', 'url(#filter)')
    )
      return stop
    const resize = new ResizeObserver(([entry]) => {
      if (!entry || solid.matches) return
      const w = parent.clientWidth,
        h = parent.clientHeight
      if (!w || !h) return
      const c = document.createElement('canvas'),
        s = Math.min(1, 768 / Math.max(w, h))
      c.width = Math.ceil(w * s)
      c.height = Math.ceil(h * s)
      const ctx = c.getContext('2d')
      if (!ctx) return
      const pixels = ctx.createImageData(c.width, c.height)
      // SVG has an 8-bit displacement field and a circular CSS clip.
      // Use the shared meniscus profile and a conservative encoding range.
      const size = Math.min(w, h) * 0.5
      const r = clamp(radius, size)
      const depth = config.depth ?? defaults.depth
      const zoom = config.magnification ?? defaults.magnification
      const thickness = Math.min(256, r * 0.44 + size * 0.56)
      const band = Math.max(0.01, Math.min(176, r * (0.37 + 0.63 * depth)))
      const travel = thickness * (1.08 + 0.6 * depth)
      const range = Math.max(1, 1.3 * travel + (0.5 * Math.max(w, h) * zoom) / (1 + zoom))
      const encode = (d: number) => 128 - (127 * d) / range
      for (let i = 0; i < pixels.data.length; i += 4) {
        const x = (((i / 4) % c.width) + 0.5) / s - w / 2,
          y = (Math.floor(i / 4 / c.width) + 0.5) / s - h / 2
        const a = Math.abs(x) - w / 2 + r,
          b = Math.abs(y) - h / 2 + r
        const len = Math.hypot(Math.max(a, 0), Math.max(b, 0))
        const d = r - len - Math.min(0, Math.max(a, b))
        const shoulder = clamp(1 - d / band)
        const t = Math.min(0.99999, shoulder * shoulder * (0.24 + 0.76 * shoulder))
        const ci = Math.sqrt(1 - t * t),
          ct = Math.sqrt(1.49 * 1.49 - t * t)
        const shift = (travel * t * (ct - ci)) / (ci * ct + t * t)
        const nx = Math.sign(x) * (len ? Math.max(a, 0) / len : Number(a > b))
        const ny = Math.sign(y) * (len ? Math.max(b, 0) / len : Number(b >= a))
        const dx = 0.16 * nx + ((2 * x) / w) * (0.86 + 0.25 * ny * ny)
        const dy = 0.16 * ny + ((2 * y) / h) * (0.86 + 0.25 * nx * nx)
        pixels.data[i] = encode(shift * dx + (x * zoom) / (1 + zoom))
        pixels.data[i + 1] = encode(shift * dy + (y * zoom) / (1 + zoom))
        // Blue carries the shoulder mask. A single uniform blur after
        // refraction wipes out the compressed reflection near the rim.
        pixels.data[i + 2] = 255 * Math.min(1, shoulder * shoulder * 2.8)
        pixels.data[i + 3] = 255
      }
      ctx.putImageData(pixels, 0, 0)
      setMap({ src: c.toDataURL(), scale: range * 2, width: w, height: h })
    })
    const update = () => {
      if (solid.matches) {
        resize.disconnect()
        reset()
        setMap(undefined)
      } else resize.observe(parent)
    }
    solid.addEventListener('change', update)
    update()
    return () => {
      solid.removeEventListener('change', update)
      resize.disconnect()
      stop()
    }
  }, [radius, config.depth, config.magnification])
  const distance = (map?.scale ?? 0) * config.refraction
  const spread = config.dispersion * 9 * config.refraction
  const frost = config.blur * 0.5
  return (
    <>
      <svg width="0" height="0" aria-hidden ref={ref} style={{ position: 'absolute' }}>
        {map && (
          <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            {/* Percentages can resolve against the zero-size SVG instead of the filtered element. */}
            <feImage
              href={map.src}
              x={0}
              y={0}
              width={map.width}
              height={map.height}
              preserveAspectRatio="none"
              result="vector"
            />
            {frost > 0 && (
              <feGaussianBlur
                in="SourceGraphic"
                stdDeviation={Math.min(1.25, frost * 0.24)}
                edgeMode="duplicate"
                result="polish"
              />
            )}
            {[distance + spread, distance, distance - spread].map((scale, i) => (
              <Fragment key={i}>
                <feDisplacementMap
                  in={frost ? 'polish' : 'SourceGraphic'}
                  in2="vector"
                  xChannelSelector="R"
                  yChannelSelector="G"
                  scale={scale}
                />
                <feColorMatrix
                  result={'band' + i}
                  values={Array.from({ length: 20 }, (_, j) => (j === i * 6 || j === 18 ? 1 : 0)).join(
                    ' ',
                  )}
                />
              </Fragment>
            ))}
            <feBlend in="band0" in2="band1" mode="screen" result="rg" />
            <feBlend in="rg" in2="band2" mode="screen" result="glass" />
            {frost > 0 && (
              <>
                <feGaussianBlur in="glass" stdDeviation={frost} edgeMode="duplicate" result="body" />
                <feColorMatrix
                  in="vector"
                  values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0"
                  result="shoulder"
                />
                <feComposite in="glass" in2="shoulder" operator="in" result="rim" />
                <feComposite in="rim" in2="body" operator="over" />
              </>
            )}
          </filter>
        )}
      </svg>
      {map && (
        <span className="pg-dom" aria-hidden style={{ backdropFilter: `url(#${id}) saturate(1.25)` }} />
      )}
    </>
  )
}

function useLens(
  radius: number,
  mode: GlassOptions['mode'],
  config?: Partial<Optics>,
  sampleAt?: [number, number],
  material?: Material,
) {
  const { scene, settings, inside } = useContext(Context)
  const canvas = useRef<HTMLCanvasElement>(null)
  const o = materialOptics(settings, material, config)
  const liquid = mode === 'liquid' && !inside
  useEffect(() => {
    if (!liquid || !scene || !canvas.current) return
    return scene.add({ canvas: canvas.current, radius, settings: o, fixedSample: sampleAt })
  }, [
    liquid,
    scene,
    radius,
    o.blur,
    o.refraction,
    o.depth,
    o.magnification,
    o.dispersion,
    o.specular,
    o.adaptive,
    sampleAt?.[0],
    sampleAt?.[1],
  ])
  const vars = { '--pg-blur': o.blur + 'px', '--pg-light': o.specular } as CSSProperties
  return {
    scene,
    o,
    inside,
    vars,
    layer:
      liquid && (scene ? <canvas aria-hidden ref={canvas} /> : <DomLens radius={radius} config={o} />),
  }
}
export function Glass({
  radius = 24,
  mode = 'liquid',
  optics: config,
  material,
  style,
  children,
  className = '',
  sampleAt,
  tilt = 0,
  ...rest
}: SurfaceProps) {
  const { scene, o, vars, layer } = useLens(radius, mode, config, sampleAt, material)
  useLayoutEffect(() => scene?.invalidate(), [scene, tilt])
  return (
    <div
      {...rest}
      className={'pg ' + className}
      data-mode={mode}
      data-tilt={tilt}
      style={{ borderRadius: radius, rotate: tilt ? tilt + 'deg' : undefined, ...vars, ...style }}
    >
      {layer}
      <Context.Provider value={{ scene, settings: o, inside: true }}>{children}</Context.Provider>
    </div>
  )
}
export type CardProps = SurfaceProps & { onPress?: () => void; disabled?: boolean }
export function Card({
  ref: external,
  onClick,
  onPress,
  disabled,
  className,
  children,
  radius = 24,
  style,
  mode,
  optics,
  material,
  tilt,
  sampleAt,
  ...props
}: CardProps) {
  const context = useContext(Context)
  const grouped = useContext(Grouped)
  const action = onClick ?? onPress
  const inactive = !!disabled || String(props['aria-disabled']) === 'true'
  const active = !!action && !inactive
  const ref = useContact<HTMLDivElement>(active && !grouped && 'card', context.scene)
  useImperativeHandle(external, () => ref.current!, [!!grouped && !!action])
  const target: Div = {
    role: action ? 'button' : undefined,
    tabIndex: active ? 0 : undefined,
    ...props,
    ref,
    'aria-disabled': disabled || props['aria-disabled'],
    onClick: active ? action : undefined,
    onKeyDown(e) {
      props.onKeyDown?.(e)
      if (!active || e.defaultPrevented || e.target !== e.currentTarget) return
      if (e.key === ' ') e.preventDefault()
      if (e.key === 'Enter' && !e.repeat) e.currentTarget.click()
    },
    onKeyUp(e) {
      props.onKeyUp?.(e)
      if (active && !e.defaultPrevented && e.target === e.currentTarget && e.key === ' ')
        e.currentTarget.click()
    },
  }
  const face = {
    radius,
    style,
    mode,
    optics,
    material,
    tilt,
    sampleAt,
    className: 'pg-card ' + (className ?? ''),
    children: grouped ? <Grouped.Provider value={false}>{children}</Grouped.Provider> : children,
  }
  if (!grouped || !action) return <Glass {...target} {...face} />
  return (
    <div {...target} className="pg-card-target" style={{ borderRadius: radius }}>
      <Context.Provider value={grouped === 'shared' ? { ...context, inside: true } : context}>
        <Glass {...face} data-pg-face={radius} />
      </Context.Provider>
    </div>
  )
}

export type GlassGroupProps = GlassGroupOptions & { children: ReactNode }
export function GlassGroup({ gap = 8, ...props }: GlassGroupProps) {
  return <ConnectedGroup {...props} gap={gap} attract />
}
export function ButtonGroup(props: Omit<GlassGroupProps, 'direction'>) {
  return <ConnectedGroup {...props} attract={false} />
}
function ConnectedGroup(props: GlassGroupProps & { attract: boolean }) {
  const { scene, settings, inside } = useContext(Context)
  const items = Children.toArray(props.children)
  const shared =
    scene &&
    !inside &&
    items.length >= 2 &&
    items.length <= groupLimit &&
    items.every((item) => {
      if (
        !isValidElement<CardProps | ButtonProps>(item) ||
        !canShareGlass(item.props) ||
        String(item.props['aria-disabled']) === 'true'
      )
        return false
      if (props.attract && !item.props.onClick && !item.props.onPress) return false
      if (item.type === Card) return props.attract
      return (
        (item.type === Button || item.type === IconButton) &&
        (props.attract || item.props.radius == null)
      )
    })
  return <Group {...props} scene={scene} settings={shared ? settings : undefined} />
}
export type ButtonProps = ComponentProps<'button'> &
  GlassOptions & {
    variant?: ButtonVariant
    onPress?: () => void
  }
export function Button({
  variant = 'glass',
  onClick,
  onPress,
  material,
  className = '',
  children,
  mode = 'liquid',
  optics: config,
  radius = 999,
  style,
  ...props
}: ButtonProps) {
  const grouped = useContext(Grouped)
  const { inside, scene, vars, layer } = useLens(
    radius,
    grouped === 'shared' || variant === 'plain' ? 'solid' : mode,
    config,
    undefined,
    material,
  )
  const ref = useContact<HTMLButtonElement>(
    !grouped && !props.disabled && (inside || variant === 'plain' ? 'inset' : 'button'),
    inside ? undefined : scene,
  )
  useImperativeHandle(props.ref, () => ref.current!, [])
  const content = (
    <>
      {!inside && variant !== 'plain' && (
        <span className="pg pg-button-surface" aria-hidden data-mode={mode} style={vars}>
          {layer}
        </span>
      )}
      {children}
    </>
  )
  return (
    <button
      type="button"
      data-variant={variant}
      onClick={onClick ?? onPress}
      className={'pg-btn ' + className}
      style={inside ? style : { borderRadius: radius, ...style }}
      {...props}
      ref={ref}
    >
      {grouped ? (
        <span className="pg-face" data-pg-face={radius}>
          {content}
        </span>
      ) : (
        content
      )}
    </button>
  )
}
export function IconButton(props: ComponentProps<typeof Button> & { 'aria-label': string }) {
  return <Button {...props} className={'pg-icon ' + (props.className ?? '')} />
}
export function TextField(props: ComponentProps<'input'>) {
  return <input {...props} className={'pg-field ' + (props.className ?? '')} />
}
export function Checkbox({
  label,
  checked,
  onChange,
  disabled,
  accentColor = '#007aff',
}: {
  label: string
  checked: boolean
  onChange: (next: boolean) => void
  disabled?: boolean
  accentColor?: string
}) {
  return (
    <Button
      role="checkbox"
      aria-checked={checked}
      className="pg-checkbox"
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span aria-hidden style={{ '--pg-accent': accentColor } as CSSProperties}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path
            d="M3 8.5 6.5 12 13 4"
            pathLength="1"
            stroke="white"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {label}
    </Button>
  )
}
export function Switch({
  accentColor,
  style,
  checked,
  onChange,
  label,
  ...rest
}: Omit<ComponentProps<'button'>, 'onChange' | 'role' | 'aria-checked' | 'onClick'> & {
  accentColor?: string
  checked: boolean
  onChange: (next: boolean) => void
  label: string
}) {
  const { layer, scene } = useLens(999, 'liquid')
  const { cap, change } = useThumb(checked, rest.disabled, scene)
  change.current = onChange
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      {...rest}
      style={{ '--pg-accent': accentColor, ...style } as CSSProperties}
      className={'pg-switch ' + (rest.className ?? '')}
      onClick={() => onChange(!checked)}
    >
      <span className="pg-cap" aria-hidden ref={cap}>
        {scene && layer}
      </span>
    </button>
  )
}
export function Slider({
  accentColor,
  label,
  value,
  min = 0,
  max = 100,
  onChange,
  style,
  ...rest
}: Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'min' | 'max' | 'type'> & {
  label: string
  value: number
  min?: number
  max?: number
  accentColor?: string
  onChange: (value: number) => void
}) {
  return (
    <input
      {...rest}
      aria-label={label}
      type="range"
      className={'pg-range ' + (rest.className ?? '')}
      style={
        {
          '--pg-fill': accentColor,
          '--pg-value': clamp((value - min) / (max - min)) * 100 + '%',
          ...style,
        } as CSSProperties
      }
      value={value}
      min={min}
      max={max}
      onChange={(e) => onChange(e.target.valueAsNumber)}
    />
  )
}
export type Item<T extends string> = { value: T; label: string; icon?: ReactNode; disabled?: boolean }
export interface Selection<T extends string> {
  items: readonly Item<T>[]
  value: T
  onChange: (v: T) => void
  label: string
  className?: string
  disabled?: boolean
}
/** Attach to an absolutely positioned lens beside links with aria-current="page". */
export function useNavigationLens() {
  return useLiquid('navigation', useContext(Context).scene?.repaint)
}

function Highlight({ kind }: { kind: 'segment' | 'tab' | 'dock' | 'toolbar' }) {
  const { scene } = useContext(Context)
  const marker = useLiquid(kind, scene?.repaint)
  const lens = kind === 'segment' || kind === 'tab'
  const { layer, vars } = useLens(999, lens && scene ? 'liquid' : 'blur', {
    blur: 1.6,
    magnification: 0.3,
    depth: 0.86,
    refraction: 0.84,
  })
  return (
    <div
      ref={marker}
      className={lens ? 'pg-marker' : kind === 'dock' ? 'pg-dot' : 'pg-highlight'}
      style={vars}
      aria-hidden
    >
      {layer}
      <svg className="pg-rim" width="100%" height="100%">
        <path />
      </svg>
    </div>
  )
}
function Choices<T extends string>({
  items,
  value,
  onChange,
  label,
  className = '',
  variant,
  disabled,
}: Selection<T> & { variant: 'segment' | 'dock' | 'tab' }) {
  const outer = useContext(Context)
  return (
    <Glass
      role="group"
      aria-label={label}
      radius={variant === 'dock' ? 30 : 50}
      className={`pg-row pg-${variant} ${className}`}
    >
      <Context.Provider value={outer}>
        <Highlight kind={variant} />
      </Context.Provider>
      {items.map((i) => (
        <Button
          key={i.value}
          disabled={disabled || i.disabled}
          aria-pressed={i.value === value}
          aria-label={i.label}
          title={i.label}
          onClick={() => onChange(i.value)}
        >
          <span className="pg-choice-content">
            {i.icon}
            {variant !== 'dock' || !i.icon ? i.label : null}
          </span>
        </Button>
      ))}
    </Glass>
  )
}
export function SegmentedControl<T extends string>(props: Selection<T>) {
  return <Choices {...props} variant="segment" />
}
export function TabBar<T extends string>(props: Selection<T>) {
  return <Choices {...props} variant="tab" />
}
export function Dock<T extends string>(props: Selection<T>) {
  return <Choices {...props} variant="dock" />
}
export function Progress({ value, label }: { value: number; label: string }) {
  return <progress className="pg-progress" aria-label={label} max={1} value={clamp(value)} />
}
export function Badge(props: ComponentProps<'span'>) {
  return <span {...props} className={'pg-badge ' + (props.className ?? '')} />
}
export function Toast({
  children,
  onDismiss,
  duration = 3200,
  ...props
}: SurfaceProps & { onDismiss?: () => void; duration?: number }) {
  const dismiss = useRef(onDismiss)
  dismiss.current = onDismiss
  const autoDismiss = !!onDismiss
  useEffect(() => {
    if (!duration || !autoDismiss) return
    const id = setTimeout(() => dismiss.current?.(), duration)
    return () => clearTimeout(id)
  }, [duration, autoDismiss])
  return (
    <Glass role="status" {...props} className={'pg-toast ' + (props.className ?? '')}>
      {children}
    </Glass>
  )
}
export interface OverlayProps {
  open: boolean
  onClose: () => void
  label: string
  children: ReactNode
  className?: string
  anchorRef?: RefObject<HTMLElement | null>
}
type EditorProps = OverlayProps & { onConfirm?: () => void; colorScheme?: 'light' | 'dark' }
export type SheetProps = EditorProps & { expandable?: boolean }
export type DialogProps = EditorProps & { form?: boolean }
function Overlay({
  form,
  expandable,
  colorScheme,
  onConfirm,
  open,
  onClose,
  label,
  children,
  className = '',
  anchorRef,
  kind,
}: SheetProps & DialogProps & { kind: PanelKind }) {
  const context = useContext(Context)
  const { ref, mounted, handle } = usePanel(
    open,
    kind,
    anchorRef,
    onClose,
    form ? undefined : context.scene?.repaint,
    expandable,
    form,
  )
  const value = useMemo(() => ({ ...context, inside: false }), [context])
  const sheet = kind === 'sheet' || (kind === 'actions' && !anchorRef)
  const close = kind === 'dialog' || kind === 'sheet' || kind === 'popover'
  if (!mounted || typeof document === 'undefined') return null
  return createPortal(
    <dialog
      aria-label={label}
      role={kind === 'alert' ? 'alertdialog' : undefined}
      aria-modal="true"
      style={(expandable || form) && colorScheme ? { colorScheme } : undefined}
      data-expandable={expandable || undefined}
      data-form={form || undefined}
      onClickCapture={(e) => {
        if (!open) {
          e.preventDefault()
          e.stopPropagation()
        }
      }}
      className={`pg-dialog pg-panel-${kind} ${sheet ? 'pg-sheet' : ''} ${className}`}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        if (open) onClose()
      }}
      onClick={(e) => {
        if (open && kind !== 'alert' && e.target === e.currentTarget) onClose()
      }}
    >
      <Context.Provider value={value}>
        <Glass
          mode={form ? 'solid' : 'liquid'}
          radius={sheet || form ? 36 : kind === 'alert' ? 32 : 28}
          optics={{ blur: expandable ? 20 : 16, depth: 0.76 }}
        >
          {(expandable || form) && (
            <div className="pg-sheet-header">
              <button type="button" aria-label="Close" onClick={onClose}>
                ×
              </button>
              {form ? (
                <h2 className="pg-form-title">{label}</h2>
              ) : (
                <button
                  type="button"
                  className="pg-grabber"
                  aria-label="Expand sheet"
                  aria-expanded={false}
                >
                  {label}
                </button>
              )}
              {onConfirm && (
                <button type="button" aria-label="Done" onClick={onConfirm}>
                  ✓
                </button>
              )}
            </div>
          )}
          {sheet && !expandable && <span className="pg-grabber" aria-hidden {...handle} />}
          {close && !expandable && !form && (
            <IconButton className="pg-close" aria-label="Close" onClick={onClose}>
              ×
            </IconButton>
          )}
          <div className="pg-panel-body">{children}</div>
        </Glass>
      </Context.Provider>
    </dialog>,
    document.body,
  )
}
export function Dialog(props: DialogProps) {
  return <Overlay {...props} kind="dialog" />
}
export function Sheet(props: SheetProps) {
  return <Overlay {...props} kind="sheet" />
}
export function Popover(props: OverlayProps) {
  return <Overlay {...props} kind="popover" />
}

type Commands = Omit<OverlayProps, 'children'> & { actions: readonly Action[]; cancelLabel?: string }

export function Menu({
  actions,
  ...props
}: Omit<Commands, 'actions' | 'cancelLabel'> & {
  actions: readonly (Action & { icon?: ReactNode; checked?: boolean })[]
}) {
  const checks = actions.some((a) => a.checked !== undefined)
  return (
    <Overlay {...props} kind="menu">
      <div role="menu" aria-label={props.label} onKeyDown={navigateMenu}>
        {actions.map((a) => (
          <button
            type="button"
            key={a.label}
            role={a.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
            aria-checked={a.checked}
            disabled={a.disabled}
            className={a.destructive ? 'pg-danger' : ''}
            onClick={() => {
              props.onClose()
              a.onPress()
            }}
          >
            {checks && (
              <span aria-hidden className="pg-check">
                {a.checked ? '✓' : ''}
              </span>
            )}
            {a.icon && <span aria-hidden>{a.icon}</span>}
            {a.label}
          </button>
        ))}
      </div>
    </Overlay>
  )
}

function PanelChoices({
  actions,
  cancelLabel = 'Cancel',
  message,
  kind,
  ...props
}: Commands & { message?: string; kind: 'alert' | 'actions' }) {
  const alert = kind === 'alert'
  const cancel = (
    <Button className="pg-cancel" variant="plain" onClick={props.onClose}>
      {cancelLabel}
    </Button>
  )
  return (
    <Overlay {...props} kind={kind} className={'pg-actions ' + (props.className ?? '')}>
      <strong>{props.label}</strong>
      {message && <p>{message}</p>}
      <div className={alert && actions.length === 1 ? 'pg-pair' : 'pg-stack'}>
        {alert && cancel}
        {actions.map((a) => (
          <Button
            key={a.label}
            variant={a.destructive ? 'destructive' : alert ? 'prominent' : 'glass'}
            disabled={a.disabled}
            onClick={() => {
              props.onClose()
              a.onPress()
            }}
          >
            {a.label}
          </Button>
        ))}
        {!alert && (!props.anchorRef || cancelLabel !== 'Cancel') && cancel}
      </div>
    </Overlay>
  )
}
export function ActionSheet(props: Commands) {
  return <PanelChoices {...props} kind="actions" />
}
export function Alert(props: Commands & { message?: string }) {
  return <PanelChoices {...props} kind="alert" />
}

export function NavigationBar({
  title,
  leading,
  trailing,
  className = '',
}: {
  title: string
  leading?: ReactNode
  trailing?: ReactNode
  className?: string
}) {
  return (
    <div className={'pg-navigation ' + className} role="group" aria-label={title}>
      <div>{leading}</div>
      <strong>{title}</strong>
      <div>{trailing}</div>
    </div>
  )
}
export function Toolbar({
  label,
  children,
  className = '',
  expanded,
}: {
  label: string
  children: ReactNode
  className?: string
  /** Keep the last action visible when the toolbar folds. */
  expanded?: boolean
}) {
  const actions = Children.toArray(children)
  return (
    <Glass radius={32} role="group" aria-label={label} className={'pg-toolbar ' + className}>
      <Highlight kind="toolbar" />
      {expanded === undefined ? (
        children
      ) : (
        <>
          <div className="pg-fold" inert={!expanded} aria-hidden={!expanded}>
            <div>{actions.slice(0, -1)}</div>
          </div>
          {actions.at(-1)}
        </>
      )}
    </Glass>
  )
}

export function Stepper({
  label,
  value,
  onChange,
  disabled,
  ...options
}: RangeOptions & {
  label: string
  value: number
  onChange: (value: number) => void
  disabled?: boolean
}) {
  const model = range(value, options)
  return (
    <Toolbar label={label} className="pg-stepper">
      <IconButton
        variant="plain"
        aria-label={'Decrease ' + label}
        disabled={disabled || model.current === model.previous}
        onClick={() => onChange(model.previous)}
      >
        −
      </IconButton>
      <span aria-hidden />
      <IconButton
        variant="plain"
        aria-label={'Increase ' + label}
        disabled={disabled || model.current === model.next}
        onClick={() => onChange(model.next)}
      >
        +
      </IconButton>
    </Toolbar>
  )
}

export function SearchField({
  label,
  value,
  onChange,
  disabled,
  placeholder = 'Search',
  clearLabel = 'Clear search',
}: {
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  placeholder?: string
  clearLabel?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <Glass radius={28} className="pg-search">
      <svg
        aria-hidden
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <circle cx="8" cy="8" r="6" />
        <path d="M12.5 12.5 18 18" />
      </svg>
      <input
        type="search"
        enterKeyHint="search"
        ref={input}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
        disabled={disabled}
      />
      {value && !disabled && (
        <IconButton
          variant="plain"
          aria-label={clearLabel}
          onClick={() => {
            onChange('')
            input.current?.focus()
          }}
        >
          <span>×</span>
        </IconButton>
      )}
    </Glass>
  )
}

export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  onClick,
  disabled,
}: {
  title: string
  subtitle?: string
  leading?: ReactNode
  trailing?: ReactNode
  onClick?: () => void
  disabled?: boolean
}) {
  const content = (
    <>
      {leading}
      <span className="pg-list-label">
        {title}
        {subtitle && <small>{subtitle}</small>}
      </span>
      {trailing ?? (onClick && <span aria-hidden className="pg-chevron" />)}
    </>
  )
  return onClick ? (
    <button type="button" className="pg-list" onClick={onClick} disabled={disabled}>
      {content}
    </button>
  ) : (
    <div className="pg-list">{content}</div>
  )
}
