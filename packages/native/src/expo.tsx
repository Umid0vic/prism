import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type ComponentRef,
  type RefObject,
} from 'react'
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type LayoutRectangle,
  type ViewProps,
} from 'react-native'
import Svg, { Defs, LinearGradient, Stop, G, Path, Rect } from 'react-native-svg'
import {
  itemAttraction,
  liquidShape,
  materialOptics,
  optics,
  type Material,
  scrubTarget,
} from '@prism-glass/core'
import { useReducedMotion, useSolid } from './motion.js'
import { useScrub } from './scrub.js'
import { glassMode, hasSystemGlass, PlatformGlass } from './platform.js'
import { at, advance } from './lens.js'
import { flowAdvance, flowAt, flowShape, flowTension, handover, type Span } from './flow.js'
import { FinishRim, FinishShadow } from './finish.js'
export { glassMode, useReducedMotion, useSolid }
export { GlassMorph, type GlassMorphProps } from './morph.js'
export { flowShape } from './flow.js'

export function Glass({
  radius,
  scheme = 'light',
  color,
  blurTarget,
  style,
  opacity = 0.66,
  material = 'regular',
  blur = material === 'clear' ? 10 : 18,
  finish = false,
}: {
  radius: number
  scheme?: 'dark' | 'light'
  color: string
  opacity?: number
  /** Native glass style. Clear also honors the tint opacity when Android has no blur target. */
  material?: Material
  /** Fallback blur radius in logical pixels. Defaults to 10 for clear and 18 for regular. */
  blur?: number
  blurTarget?: RefObject<ComponentRef<typeof View> | null>
  style?: ViewProps['style']
  /** Draw the specular rim, inner sheen and soft outer shadow. */
  finish?: boolean
}) {
  const solid = useSolid()
  const reduced = useReducedMotion()
  const mode = glassMode(
    solid,
    hasSystemGlass(),
    Platform.OS === 'android' ? Number(Platform.Version) : null,
    !!blurTarget,
  )
  const body = (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
    >
      <PlatformGlass
        mode={mode}
        scheme={scheme}
        material={material}
        radius={radius}
        reduced={reduced}
        target={blurTarget}
        blur={materialOptics(optics(), material, { blur }).blur}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: color,
            opacity: solid ? 1 : mode === 'tint' && material === 'regular' ? 0.95 : opacity,
          },
        ]}
      />
      {finish && !solid && <FinishRim scheme={scheme} radius={radius} />}
      {!solid && <View style={[StyleSheet.absoluteFill, style, { borderRadius: radius }]} />}
    </View>
  )
  if (!finish) return body
  // The body clips its layers, so the shadow is a sibling behind it.
  return (
    <>
      <FinishShadow scheme={scheme} radius={radius} />
      {body}
    </>
  )
}

// Ease the ramp from the bar side so the fade has no visible band at either end.
const fade = [
  [0, 1],
  [0.2, 0.9],
  [0.45, 0.6],
  [0.7, 0.28],
  [0.88, 0.08],
  [1, 0],
] as const
/** A soft fade where scrolling content meets a floating bar. Pin it to the bar's edge. */
export function ScrollEdge({
  edge,
  color,
  height = 28,
  style,
}: {
  edge: 'top' | 'bottom'
  color: string
  height?: number
  style?: ViewProps['style']
}) {
  const top = edge === 'top'

  return (
    <View
      pointerEvents="none"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[
        { position: 'absolute', left: 0, right: 0, height },
        top ? { top: 0 } : { bottom: 0 },
        style,
      ]}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="edge" x1="0%" y1={top ? '0%' : '100%'} x2="0%" y2={top ? '100%' : '0%'}>
            {fade.map(([offset, alpha]) => (
              <Stop key={offset} offset={offset} stopColor={color} stopOpacity={alpha} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#edge)" />
      </Svg>
    </View>
  )
}

function useLens(
  center: number,
  width: number,
  row: number,
  held: boolean,
  dragging: boolean,
  reduced: boolean,
) {
  const [frame, setFrame] = useState(() => at(center, width))
  const current = useRef(frame)
  const target = useRef({ center, width, row, held, dragging })
  const pending = useRef<number | null>(null)
  useLayoutEffect(
    () => () => {
      if (pending.current !== null) cancelAnimationFrame(pending.current)
      pending.current = null
    },
    [],
  )
  useLayoutEffect(() => {
    // A drag can update the target faster than the display refreshes. Keep the
    // pending frame and its clock so continuous movement never starves the lens.
    const snap = reduced || !width || !current.current.size.position || target.current.row !== row
    target.current = { center, width, row, held, dragging }
    if (snap) {
      if (pending.current !== null) cancelAnimationFrame(pending.current)
      pending.current = null
      current.current = at(center, width)
      setFrame(current.current)
      return
    }
    if (pending.current !== null) return
    // A cold tab can mount before its first display callback. Start tap
    // motion on that frame. Keep the real elapsed time for text and drags.
    let last = performance.now()
    let first = true
    const step = (time: number) => {
      const next = target.current
      const elapsed = Math.max(0, (time - last) / 1000)
      const result = advance(
        current.current,
        next.center,
        next.width,
        next.held,
        next.dragging,
        first && !next.dragging ? Math.min(elapsed, 1 / 60) : elapsed,
      )
      first = false
      last = time
      current.current = result.frame
      setFrame(result.frame)
      pending.current = result.moving ? requestAnimationFrame(step) : null
    }
    pending.current = requestAnimationFrame(step)
  }, [center, width, row, held, dragging, reduced])
  return frame
}

function Lens({
  shape,
  top,
  h,
  color,
  solid,
  tilt = 0,
  edge,
}: {
  shape: ReturnType<typeof liquidShape>
  top: number
  h: number
  color: string
  solid: boolean
  tilt?: number
  edge?: string
}) {
  const pad = edge ? 0 : 3
  // The head and tail already track travel. Lean the reflection toward the leading edge.
  const skew = 12 - 28 * tilt
  // Reserve two points for lift and one for the rim, even when a row
  // has no padding. Do not expand the responder or the measured text.
  return (
    <View style={{ position: 'absolute', top: -pad, bottom: -pad, left: -pad, right: -pad }}>
      <Svg width="100%" height="100%">
        {!solid && (
          <Defs>
            {edge ? (
              <>
                <LinearGradient id="rim" x1="0%" y1="0%" x2="0%" y2="100%">
                  <Stop offset="0" stopColor="white" stopOpacity={0.85} />
                  <Stop offset="0.5" stopColor="white" stopOpacity={0.22} />
                  <Stop offset="1" stopColor="white" stopOpacity={0.6} />
                </LinearGradient>
                <LinearGradient id="glint" x1="0%" y1="0%" x2="22%" y2="100%">
                  <Stop offset="0" stopColor="white" stopOpacity={0.34} />
                  <Stop offset="0.48" stopColor="white" stopOpacity={0.02} />
                  <Stop offset="1" stopColor="white" stopOpacity={0.09} />
                </LinearGradient>
              </>
            ) : (
              <>
                <LinearGradient id="rim" x1="18%" y1="0%" x2="82%" y2="100%">
                  <Stop offset="0" stopColor="white" stopOpacity={0.96} />
                  <Stop offset="0.32" stopColor="white" stopOpacity={0.32} />
                  <Stop offset="0.64" stopColor="#0d1b25" stopOpacity={0.46} />
                  <Stop offset="1" stopColor="white" stopOpacity={0.84} />
                </LinearGradient>
                <LinearGradient id="glint" x1={50 - skew + '%'} y1="0%" x2={50 + skew + '%'} y2="100%">
                  <Stop offset="0" stopColor="white" stopOpacity={0.34 + 0.16 * shape.energy} />
                  <Stop offset="0.21" stopColor="white" stopOpacity={0.08} />
                  <Stop offset="0.44" stopColor="white" stopOpacity={0} />
                  <Stop offset="0.8" stopColor="#102331" stopOpacity={0.1} />
                  <Stop offset="1" stopColor="white" stopOpacity={0.19} />
                </LinearGradient>
              </>
            )}
          </Defs>
        )}
        <G
          translateX={pad + shape.left}
          translateY={pad + top + (h * (1 - shape.scaleY)) / 2}
          scaleY={shape.scaleY}
        >
          <Path
            d={shape.path}
            fill={color}
            fillOpacity={solid ? 1 : edge ? 1 - 0.18 * shape.energy : 0.94 - 0.12 * shape.energy}
            stroke={solid ? 'none' : 'url(#rim)'}
            strokeWidth={1}
            strokeOpacity={edge ? 0.56 + 0.44 * shape.energy : 0.84 + 0.16 * shape.energy}
          />
          {!solid && <Path d={shape.path} fill="url(#glint)" stroke={edge ?? 'none'} strokeWidth={1} />}
        </G>
      </Svg>
    </View>
  )
}

type Row = { id: number; y: number; height: number; target: Span; start: Span; exiting: boolean }
export interface TextHighlightProps {
  /** Physical coordinates relative to the text container, including in RTL. */
  box: LayoutRectangle
  color: string
  edge: string
  reduceMotion?: boolean
  testID?: string
  /** Corner radius in points. @default half the box height, a capsule */
  radius?: number
  /** Reading direction. On a new row the highlight fills in from the reading side. @default 'ltr' */
  direction?: 'ltr' | 'rtl'
}
/**
 * One passive highlight that flows from word to word. The edge in the
 * direction of travel reaches the next word first. The other edge lets go of
 * the previous word a moment later, so both words are lit while the shape
 * stretches. On a new row the old row drains out and the new row fills in.
 * The glyphs and hit regions never move.
 */
export function TextHighlight({ box, direction = 'ltr', ...props }: TextHighlightProps) {
  const reduced = useReducedMotion() || !!props.reduceMotion
  const { x, y, width, height } = box
  const valid = [x, y, width, height].every(Number.isFinite) && width > 0 && height > 0
  const [rows, setRows] = useState<Row[]>([])
  const ids = useRef(0)
  useLayoutEffect(() => {
    if (!valid) return
    const target = { left: x, right: x + width }
    setRows((old) => {
      const current = old.find((row) => !row.exiting)
      if (current && current.y === y && !reduced)
        return old.map((row) => (row === current ? { ...row, target, height } : row))
      const id = ids.current++
      if (!current || reduced) {
        // The first word grows in from its middle.
        const middle = x + width / 2
        const start =
          current || reduced ? target : { left: middle - width * 0.39, right: middle + width * 0.39 }
        return [{ id, y, height, target, start, exiting: false }]
      }
      const { exit, enter } = handover(current.target, target, y > current.y, direction === 'rtl')
      return [
        ...old.filter((row) => row.exiting),
        { ...current, target: exit, exiting: true },
        { id, y, height, target, start: enter, exiting: false },
      ]
    })
  }, [x, y, width, height, valid, reduced, direction])
  if (!valid) return null

  return (
    <>
      {rows.map((row) => (
        <FlowRow
          key={row.id}
          row={row}
          color={props.color}
          edge={props.edge}
          radius={props.radius}
          reduced={reduced}
          testID={props.testID && (row.exiting ? props.testID + '-exit' : props.testID)}
          onDone={(id) => setRows((old) => old.filter((item) => item.id !== id))}
        />
      ))}
    </>
  )
}
function FlowRow({
  row,
  color,
  edge,
  radius,
  reduced,
  testID,
  onDone,
}: {
  row: Row
  color: string
  edge: string
  radius?: number
  reduced: boolean
  testID?: string
  onDone: (id: number) => void
}) {
  const solid = useSolid()
  const { frame, moving } = useFlow(row.target, row.start, reduced)
  const left = frame.left.position
  const right = frame.right.position
  // A new target arrives before the next frame. Wait until the edges reach it.
  const done =
    row.exiting &&
    !moving &&
    Math.abs(left - row.target.left) < 0.05 &&
    Math.abs(right - row.target.right) < 0.05
  useLayoutEffect(() => {
    if (done) onDone(row.id)
  }, [done, row.id, onDone])
  const shape =
    right - left < 1
      ? null
      : flowShape(left, right, row.height, radius ?? row.height / 2, flowTension(frame, row.height))

  return (
    <View
      pointerEvents="none"
      aria-hidden
      testID={testID}
      style={{ position: 'absolute', start: 0, end: 0, top: row.y, height: row.height }}
    >
      {shape && <Lens shape={shape} top={0} h={row.height} color={color} edge={edge} solid={solid} />}
    </View>
  )
}
function useFlow(target: Span, start: Span, reduced: boolean) {
  const [state, setState] = useState(() => ({
    frame: flowAt(reduced ? target : start),
    moving: !reduced,
  }))
  const current = useRef(state.frame)
  const goal = useRef(target)
  const pending = useRef<number | null>(null)
  useLayoutEffect(
    () => () => {
      if (pending.current !== null) cancelAnimationFrame(pending.current)
      pending.current = null
    },
    [],
  )
  const { left, right } = target
  useLayoutEffect(() => {
    goal.current = { left, right }
    if (reduced) {
      if (pending.current !== null) cancelAnimationFrame(pending.current)
      pending.current = null
      current.current = flowAt(goal.current)
      setState({ frame: current.current, moving: false })
      return
    }
    // Keep a running animation. It reads the latest goal on each frame.
    if (pending.current !== null) return
    let last = performance.now()
    let first = true
    const step = (time: number) => {
      const elapsed = Math.max(0, (time - last) / 1000)
      const result = flowAdvance(
        current.current,
        goal.current,
        first ? Math.min(elapsed, 1 / 60) : elapsed,
      )
      first = false
      last = time
      current.current = result.frame
      setState(result)
      pending.current = result.moving ? requestAnimationFrame(step) : null
    }
    pending.current = requestAnimationFrame(step)
  }, [left, right, reduced])
  return state
}
type Item<T extends string> = { value: T; label: string; disabled?: boolean }
export interface ExpoSelection<T extends string> {
  items: readonly Item<T>[]
  value: T
  onChange: (value: T) => void
  onLongPress?: (value: T) => void
  color: string
  renderItem: (item: Item<T>, highlighted: boolean, crossing: boolean) => ReactNode
  style?: ViewProps['style']
  itemStyle?: ViewProps['style']
  itemBackground?: ViewProps['style']
  role?: 'radio' | 'tab'
  reduceMotion?: boolean
  /** Called once when a tap or a drag release commits a different value. Use it for haptics. */
  onSelectionFeedback?: () => void
}
const mid = (box: LayoutRectangle) => box.x + box.width / 2
function Choices<T extends string>({
  items,
  value,
  onChange,
  onLongPress,
  color,
  renderItem,
  style,
  itemStyle,
  itemBackground,
  role = 'tab',
  reduceMotion,
  onSelectionFeedback,
  tab,
}: ExpoSelection<T> & { tab: boolean }) {
  const [bounds, measure] = useState<Record<string, LayoutRectangle>>({})
  const [{ width, height }, resize] = useState({ width: 0, height: 0 })
  const [preview, follow] = useState<{ key: T; x?: number } | null>(null)
  const [focus, setFocus] = useState<T | null>(null)
  const reduced = useReducedMotion()
  const solid = useSolid()
  const choose = (next: T) => {
    if (next !== value) onSelectionFeedback?.()
    onChange(next)
  }
  const rect = bounds[preview?.key ?? value]
  const boxes = items.map((i) => bounds[i.value])
  const ready = !!rect && boxes.every((b) => !!b && b.width > 0 && b.height > 0)
  const singleRow = ready && boxes.every((b) => b?.y === rect.y)
  const handlers = useScrub(
    singleRow ? width : 0,
    height,
    (i, x) => {
      const item = items[i],
        box = boxes[i],
        first = boxes[0],
        last = boxes[boxes.length - 1]
      if (!item || !box || !first || !last) follow(null)
      else
        follow({
          key: item.value,
          x: x === undefined ? undefined : scrubTarget(x, mid(box), box.width, mid(first), mid(last)),
        })
    },
    (x) => boxes.findIndex((b, i) => b && x >= b.x && x < b.x + b.width && !items[i]?.disabled),
    (i) => choose(items[i]!.value),
  )
  const frame = useLens(
    preview?.x ?? (rect ? mid(rect) : 0),
    ready ? rect.width : 0,
    rect?.y ?? 0,
    !!preview,
    preview?.x !== undefined,
    reduced || !!reduceMotion,
  )
  const h = rect?.height ?? 1
  const head = frame.head.position
  const shape = liquidShape(head, frame.tail.position, frame.size.position, h, frame.pressure.position)
  const show = ready && frame.size.position > 0
  return (
    <View
      {...handlers}
      style={[{ flexDirection: 'row' }, style]}
      onLayout={({ nativeEvent }) => resize(nativeEvent.layout)}
    >
      {itemBackground &&
        boxes.map(
          (b, i) =>
            b && (
              <View
                key={items[i]!.value}
                pointerEvents="none"
                style={[
                  itemBackground,
                  { position: 'absolute', left: b.x, top: b.y, width: b.width, height: b.height },
                ]}
              />
            ),
        )}
      {show && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Lens
            shape={shape}
            top={rect.y}
            h={h}
            color={color}
            solid={solid}
            tilt={Math.tanh((head - frame.tail.position) / Math.max(1, h))}
          />
        </View>
      )}
      {items.map((item, i) => {
        const b = boxes[i]
        const active = item.value === value
        const highlighted =
          show && b
            ? b.y === rect.y && mid(b) >= shape.left && mid(b) < shape.left + shape.length
            : active
        const crossing = !!(
          show &&
          b &&
          b.y === rect.y &&
          shape.tension > 0.02 &&
          shape.left < b.x + b.width &&
          shape.left + shape.length > b.x
        )
        const shift =
          show && b && b.y === rect.y && !item.disabled
            ? itemAttraction(mid(b) - head, b.width, shape.energy, tab)
            : { x: 0, y: 0 }
        return (
          <Pressable
            key={item.value}
            accessibilityRole={role}
            aria-checked={role === 'radio' ? active : undefined}
            accessibilityLabel={item.label}
            accessibilityState={role === 'radio' ? { checked: active } : { selected: active }}
            disabled={item.disabled}
            onFocus={() => setFocus(item.value)}
            onBlur={() => setFocus(null)}
            onLayout={({ nativeEvent: { layout } }) =>
              measure((old) => ({ ...old, [item.value]: layout }))
            }
            onPress={() => choose(item.value)}
            onLongPress={onLongPress ? () => onLongPress(item.value) : undefined}
            style={({ pressed }) => [
              itemStyle ?? { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
              !show && active && { backgroundColor: color, borderRadius: 999 },
              pressed && { opacity: 0.8 },
              focus === item.value && { outlineWidth: 2, outlineColor: color },
            ]}
          >
            <View
              pointerEvents="none"
              style={{
                alignItems: 'center',
                justifyContent: 'center',
                maxWidth: '100%',
                transform: [{ translateX: shift.x }, { translateY: shift.y }],
              }}
            >
              {renderItem(item, highlighted, crossing)}
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}
export function TabBar<T extends string>(props: ExpoSelection<T>) {
  return <Choices {...props} tab />
}
export function SegmentedControl<T extends string>(props: ExpoSelection<T>) {
  return <Choices {...props} tab={false} />
}
