import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react'
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
  type ViewProps,
  type LayoutChangeEvent,
} from 'react-native'
import { GlassView } from 'expo-glass-effect'
import { materialOptics, optics, type Material } from '@prism-glass/core'
import { useReducedMotion, useSolid } from './motion.js'
import { glassMode, hasSystemGlass, PlatformGlass } from './platform.js'
import { FinishRim, finishShadow } from './finish.js'

// Response 0.38 s and damping ratio 0.78 for unit mass: about 2 % overshoot.
const omega = (2 * Math.PI) / 0.38
const morphSpring = { stiffness: omega * omega, damping: 2 * 0.78 * omega, mass: 1 }
const AnimatedGlassView = Animated.createAnimatedComponent(GlassView)

export interface GlassMorphProps {
  /** Key of the current content. A change springs the glass to the new content size and crossfades content. */
  state: string
  /** Tint color, same meaning as `Glass.color`. */
  color: string
  /** @default 'light' */
  scheme?: 'light' | 'dark'
  /** Tint opacity. @default 0.66 */
  opacity?: number
  /** Native glass style. Clear also honors the tint opacity when Android has no blur target. */
  material?: Material
  /** Fallback blur radius in logical pixels. Defaults to 10 for clear and 18 for regular. */
  blur?: number
  /** Maximum corner radius. The effective radius is `min(radius, height / 2)`. @default 999 */
  radius?: number
  blurTarget?: RefObject<ComponentRef<typeof View> | null>
  /** `true`: the width follows the container and only the height morphs. `false`: both dimensions follow the content, centered. @default false */
  fill?: boolean
  /** Draw the specular rim, inner sheen and soft shadow. @default true */
  finish?: boolean
  /** Outer container. It spans its parent's width unless you set `width` or pin both horizontal insets. */
  style?: ViewProps['style']
  contentStyle?: ViewProps['style']
  /** Also sets `${testID}-body` on the glass body and `${testID}-content` on the measured content. */
  testID?: string
  reduceMotion?: boolean
  children: ReactNode
}

type Size = { width: number; height: number }
type Layers = { key: string; out: { key: string; children: ReactNode } | null }

/** One continuous glass body that springs to the natural size of its current content. */
export function GlassMorph({
  state,
  color,
  scheme = 'light',
  opacity = 0.66,
  material = 'regular',
  blur = material === 'clear' ? 10 : 18,
  radius = 999,
  blurTarget,
  fill = false,
  finish = true,
  style,
  contentStyle,
  testID,
  reduceMotion,
  children,
}: GlassMorphProps) {
  const solid = useSolid()
  const reduced = useReducedMotion() || !!reduceMotion
  const mode = glassMode(
    solid,
    hasSystemGlass(),
    Platform.OS === 'android' ? Number(Platform.Version) : null,
    !!blurTarget,
  )
  const screen = useWindowDimensions().width
  const [available, setAvailable] = useState<number>()
  // Measure against the container, not the animated body, so content can grow.
  const stage = available ?? screen
  const [layers, setLayers] = useState<Layers>(() => ({
    key: state,
    out: null,
  }))
  const latest = useRef(children)
  if (layers.key !== state)
    // Keep the previous content under its own key so it fades out without remounting.
    setLayers({ key: state, out: reduced ? null : { key: layers.key, children: latest.current } })
  useLayoutEffect(() => {
    latest.current = children
  })
  const [size, setSize] = useState<(Size & { stage: number }) | null>(null)
  const [shown, setShown] = useState(false)
  const [width] = useState(() => new Animated.Value(0))
  const [height] = useState(() => new Animated.Value(0))
  const target = useRef<Size | null>(null)
  useLayoutEffect(() => {
    if (!size) return
    const next = { width: size.width, height: size.height }
    if (!shown || reduced) {
      width.setValue(next.width)
      height.setValue(next.height)
      target.current = next
      if (!shown && (fill || size.stage === available)) setShown(true)
      return
    }
    const last = target.current
    target.current = next
    // Start each spring over the running one. Animated keeps its velocity.
    if (last?.width !== next.width && !fill)
      Animated.spring(width, { toValue: next.width, ...morphSpring, useNativeDriver: false }).start()
    if (last?.height !== next.height)
      Animated.spring(height, { toValue: next.height, ...morphSpring, useNativeDriver: false }).start()
  }, [size, shown, reduced, fill, available, width, height])
  useEffect(
    () => () => {
      width.stopAnimation()
      height.stopAnimation()
    },
    [width, height],
  )
  const corner = useMemo(
    () =>
      radius > 0
        ? height.interpolate({
            inputRange: [0, 2 * radius],
            outputRange: [0, radius],
            extrapolate: 'clamp',
          })
        : 0,
    [height, radius],
  )
  const flat = StyleSheet.flatten(style) ?? {}
  const pinned =
    flat.position === 'absolute' &&
    (flat.left ?? flat.start) !== undefined &&
    (flat.right ?? flat.end) !== undefined
  const measure = (event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout
    setSize((old) =>
      old && old.width === w && old.height === h && old.stage === stage
        ? old
        : { width: w, height: h, stage },
    )
  }

  const layer = (key: string, content: ReactNode, exiting: boolean) => (
    <Layer
      key={key}
      exiting={exiting}
      enter={shown && !reduced}
      reduced={reduced}
      fill={fill}
      style={contentStyle}
      testID={!exiting && testID ? testID + '-content' : undefined}
      onLayout={exiting ? undefined : measure}
      onExited={() => setLayers((old) => (old.out?.key === key ? { key: old.key, out: null } : old))}
    >
      {content}
    </Layer>
  )
  return (
    <View
      testID={testID}
      style={[!pinned && { width: '100%' }, { alignItems: fill ? 'stretch' : 'center' }, style]}
      onLayout={fill ? undefined : (event) => setAvailable(event.nativeEvent.layout.width)}
    >
      <Animated.View
        testID={testID ? testID + '-body' : undefined}
        style={[
          { height, borderRadius: corner },
          !fill && { width },
          finish && { boxShadow: finishShadow(scheme) },
        ]}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: corner, overflow: 'hidden', alignItems: 'center' },
          ]}
        >
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {mode === 'system' ? (
              <AnimatedGlassView
                isInteractive={!reduced}
                style={[StyleSheet.absoluteFill, { borderRadius: corner }]}
                glassEffectStyle={material}
                colorScheme={scheme}
              />
            ) : (
              <PlatformGlass
                mode={mode}
                scheme={scheme}
                material={material}
                radius={radius}
                reduced={reduced}
                target={blurTarget}
                blur={materialOptics(optics(), material, { blur }).blur}
              />
            )}
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: color,
                  opacity: solid ? 1 : mode === 'tint' && material === 'regular' ? 0.95 : opacity,
                },
              ]}
            />
          </View>
          {finish && !solid && <FinishRim scheme={scheme} radius={corner} />}
          <View
            pointerEvents="box-none"
            style={
              fill
                ? [StyleSheet.absoluteFill, { justifyContent: 'center' }]
                : {
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    width: stage,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }
            }
          >
            {layers.out && layer(layers.out.key, layers.out.children, true)}
            {layer(state, children, false)}
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  )
}
function Layer({
  children,
  enter,
  exiting,
  reduced,
  fill,
  style,
  testID,
  onLayout,
  onExited,
}: {
  children: ReactNode
  enter: boolean
  exiting: boolean
  reduced: boolean
  fill: boolean
  style?: ViewProps['style']
  testID?: string
  onLayout?: ViewProps['onLayout']
  onExited: () => void
}) {
  const [opacity] = useState(() => new Animated.Value(enter ? 0 : 1))
  const [scale] = useState(() => new Animated.Value(enter ? 0.96 : 1))
  const visible = useRef(!enter)
  const exited = useRef(onExited)
  exited.current = onExited
  useEffect(() => {
    if (reduced) {
      opacity.setValue(exiting ? 0 : 1)
      scale.setValue(1)
      visible.current = !exiting
      if (exiting) exited.current()
      return
    }
    if (!exiting && visible.current) return
    visible.current = false
    // The outgoing content clears quickly. The incoming content waits for the shape to lead.
    const animation = exiting
      ? Animated.timing(opacity, {
          toValue: 0,
          duration: 90,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        })
      : Animated.parallel([
          Animated.timing(opacity, {
            toValue: 1,
            duration: 180,
            delay: 60,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(scale, {
            toValue: 1,
            duration: 180,
            delay: 60,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ])
    animation.start(({ finished }) => {
      if (!finished) return
      if (exiting) exited.current()
      else visible.current = true
    })
    return () => animation.stop()
  }, [exiting, reduced, opacity, scale])

  return (
    <Animated.View
      testID={testID}
      onLayout={onLayout}
      pointerEvents={exiting ? 'none' : undefined}
      aria-hidden={exiting || undefined}
      importantForAccessibility={exiting ? 'no-hide-descendants' : undefined}
      accessibilityElementsHidden={exiting || undefined}
      style={[
        style,
        { position: 'absolute', opacity, transform: [{ scale }] },
        fill && { left: 0, right: 0 },
      ]}
    >
      {children}
    </Animated.View>
  )
}
