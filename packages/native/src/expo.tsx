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
import Svg, { Defs, LinearGradient, Stop, G, Path } from 'react-native-svg'
import { itemAttraction, liquidShape, materialOptics, optics, scrubTarget } from '@prism-glass/core'
import { useReducedMotion, useSolid } from './motion.js'
import { useScrub } from './scrub.js'
import { glassMode, hasSystemGlass, PlatformGlass } from './platform.js'
import { at, advance } from './lens.js'
export { glassMode, useReducedMotion, useSolid }

export function Glass({
  radius,
  scheme = 'light',
  color,
  blurTarget,
  style,
  opacity = 0.66,
}: {
  radius: number
  scheme?: 'dark' | 'light'
  color: string
  opacity?: number
  blurTarget?: RefObject<ComponentRef<typeof View> | null>
  style?: ViewProps['style']
}) {
  const solid = useSolid()
  const reduced = useReducedMotion()
  const mode = glassMode(
    solid,
    hasSystemGlass(),
    Platform.OS === 'android' ? Number(Platform.Version) : null,
    !!blurTarget,
  )
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
    >
      <PlatformGlass
        mode={mode}
        scheme={scheme}
        material="regular"
        radius={radius}
        reduced={reduced}
        target={blurTarget}
        blur={materialOptics(optics(), 'regular', { blur: 18 }).blur}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: color, opacity: solid ? 1 : mode === 'tint' ? 0.95 : opacity },
        ]}
      />
      {!solid && <View style={[StyleSheet.absoluteFill, style, { borderRadius: radius }]} />}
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
  enter = false,
) {
  const [frame, setFrame] = useState(() => at(center, enter && !reduced ? width * 0.78 : width))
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
  edge,
}: {
  shape: ReturnType<typeof liquidShape>
  top: number
  h: number
  color: string
  solid: boolean
  edge?: string
}) {
  const pad = edge ? 0 : 3
  // Reserve two points for lift and one for the rim, even when a row
  // has no padding. Do not expand the responder or the measured text.
  return (
    <View style={{ position: 'absolute', top: -pad, bottom: -pad, left: -pad, right: -pad }}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="rim" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor="white" stopOpacity={0.85} />
            <Stop offset="0.5" stopColor="white" stopOpacity={0.22} />
            <Stop offset="1" stopColor="white" stopOpacity={0.6} />
          </LinearGradient>
          {edge && (
            <LinearGradient id="glint" x1="0%" y1="0%" x2="22%" y2="100%">
              <Stop offset="0" stopColor="white" stopOpacity={0.34} />
              <Stop offset="0.48" stopColor="white" stopOpacity={0.02} />
              <Stop offset="1" stopColor="white" stopOpacity={0.09} />
            </LinearGradient>
          )}
        </Defs>
        <G
          translateX={pad + shape.left}
          translateY={pad + top + (h * (1 - shape.scaleY)) / 2}
          scaleY={shape.scaleY}
        >
          <Path
            d={shape.path}
            fill={color}
            fillOpacity={solid ? 1 : 1 - 0.18 * shape.energy}
            stroke={solid ? 'none' : 'url(#rim)'}
            strokeWidth={1}
            strokeOpacity={0.56 + 0.44 * shape.energy}
          />
          {edge && !solid && <Path d={shape.path} fill="url(#glint)" stroke={edge} strokeWidth={1} />}
        </G>
      </Svg>
    </View>
  )
}

export interface TextHighlightProps {
  /** Physical coordinates relative to the text container, including in RTL. */
  box: LayoutRectangle
  color: string
  edge: string
  reduceMotion?: boolean
  testID?: string
}

/** One passive lens per line. The glyphs and hit regions never move. */
export function TextHighlight(props: TextHighlightProps) {
  const { x, y, width, height } = props.box
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return null
  return <LineHighlight key={y} {...props} />
}

function LineHighlight({ box, color, edge, reduceMotion, testID }: TextHighlightProps) {
  const reduced = useReducedMotion() || !!reduceMotion
  const solid = useSolid()
  // The scrub springs catch up to rapid updates without a press or label lift.
  const frame = useLens(mid(box), box.width, box.y, false, true, reduced, true)
  const shape = liquidShape(frame.head.position, frame.tail.position, frame.size.position, box.height)
  return (
    <View
      pointerEvents="none"
      aria-hidden
      testID={testID}
      style={{ position: 'absolute', start: 0, end: 0, top: box.y, height: box.height }}
    >
      <Lens shape={shape} top={0} h={box.height} color={color} edge={edge} solid={solid} />
    </View>
  )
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
  tab,
}: ExpoSelection<T> & { tab: boolean }) {
  const [bounds, measure] = useState<Record<string, LayoutRectangle>>({})
  const [{ width, height }, resize] = useState({ width: 0, height: 0 })
  const [preview, follow] = useState<{ key: T; x?: number } | null>(null)
  const [focus, setFocus] = useState<T | null>(null)
  const reduced = useReducedMotion()
  const solid = useSolid()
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
    (i) => onChange(items[i]!.value),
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
          <Lens shape={shape} top={rect.y} h={h} color={color} solid={solid} />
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
            onPress={() => onChange(item.value)}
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
