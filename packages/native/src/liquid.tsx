import { createContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { StyleSheet, View, type GestureResponderEvent, type LayoutRectangle } from 'react-native'
import { Canvas, Group, LinearGradient, Path, vec } from '@shopify/react-native-skia'
import Animated, {
  useDerivedValue,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated'
import {
  liquidShape,
  leadingEdge,
  trailingEdge,
  scrubSpring,
  liftSpring,
  itemAttraction,
} from '@prism-glass/core'
import { useReducedMotion, useSolid } from './motion.js'

export const ToolPress = createContext<((rect: LayoutRectangle | null) => void) | null>(null)

export function useLiquid(center: number, width: number, height: number, ready = true) {
  const reduced = useReducedMotion()
  const head = useSharedValue(center)
  const tail = useSharedValue(center)
  const size = useSharedValue(width)
  const pressure = useSharedValue(0)
  const mounted = useRef(false)
  useEffect(() => {
    const snap = reduced || !mounted.current
    mounted.current = ready
    head.value = snap ? center : withSpring(center, leadingEdge)
    tail.value = snap ? center : withSpring(center, trailingEdge)
    size.value = snap ? width : withSpring(width, leadingEdge)
    if (snap) pressure.value = 0
  }, [center, width, reduced, ready, head, tail, size, pressure])
  const shape = useDerivedValue(() =>
    liquidShape(head.value, tail.value, size.value, height, pressure.value),
  )
  function follow(x: number, phase: 'hold' | 'drag' | 'release') {
    const dragging = phase === 'drag'
    if (!dragging) {
      pressure.value = reduced ? 0 : withSpring(Number(phase === 'hold'), liftSpring)
    }
    head.value = reduced ? x : withSpring(x, dragging ? scrubSpring : leadingEdge)
    tail.value = reduced ? x : withSpring(x, dragging ? leadingEdge : trailingEdge)
  }
  return { shape, head, follow }
}

export function Highlight({
  shape,
  top,
  height,
  dot = false,
}: {
  shape: SharedValue<ReturnType<typeof liquidShape>>
  top: number
  height: number
  dot?: boolean
}) {
  const solid = useSolid()
  const transform = useDerivedValue(() => [
    { translateX: shape.value.left },
    { translateY: top + (height * (1 - shape.value.scaleY)) / 2 },
    { scaleY: shape.value.scaleY },
  ])
  const fill = useDerivedValue(() => 1 - 0.42 * shape.value.energy)
  const rim = useDerivedValue(() => 0.56 + 0.44 * shape.value.energy)
  const path = useDerivedValue(() => shape.value.path)
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Group transform={transform}>
          <Path path={path} color={dot ? 'white' : '#636c82'} opacity={solid || dot ? 1 : fill}>
            {!dot && !solid && (
              <LinearGradient
                start={vec(0, 0)}
                end={vec(8, height)}
                colors={['#ffffff73', '#ffffff38', '#ffffff27', '#ffffff4a']}
              />
            )}
          </Path>
          {!dot && (
            <Path path={path} style="stroke" strokeWidth={1} opacity={solid ? 1 : rim}>
              <LinearGradient
                start={vec(0, 0)}
                end={vec(0, height)}
                colors={['#ffffffd9', '#ffffff38', '#ffffff99']}
              />
            </Path>
          )}
        </Group>
      </Canvas>
    </View>
  )
}

export function FluidItem({
  children,
  center,
  width,
  motion,
  dock,
  disabled,
}: {
  children: ReactNode
  center: number
  width: number
  motion: ReturnType<typeof useLiquid>
  dock: boolean
  disabled?: boolean
}) {
  const { head, shape } = motion
  const style = useAnimatedStyle(() => {
    const shift = itemAttraction(center - head.value, width, disabled ? 0 : shape.value.energy, dock)
    return { transform: [{ translateX: shift.x }, { translateY: shift.y }] }
  })
  return <Animated.View style={[{ flex: 1 }, style]}>{children}</Animated.View>
}

// Wait for a horizontal gesture before taking the responder from a button.
// Native scrolling retains vertical pans. Only release commits a choice.
export function useScrub(
  width: number,
  height: number,
  follow: (index: number, x?: number) => void,
  hit: (x: number) => number,
  commit: (index: number) => void,
) {
  const ref = useRef<View>(null)
  const start = useRef<{
    id: string
    x: number
    y: number
    left?: number
    top?: number
    dragging: boolean
  } | null>(null)
  const indexAt = (e: GestureResponderEvent) => {
    const { pageX, pageY } = e.nativeEvent
    const origin = start.current
    if (
      origin?.left == null ||
      origin.top == null ||
      origin.id !== e.nativeEvent.identifier ||
      pageY < origin.top ||
      pageY > origin.top + height
    )
      return -1
    return hit(pageX - origin.left)
  }
  const cancel = () => {
    start.current = null
    follow(-1)
  }
  const drag = (event: GestureResponderEvent) => {
    const index = indexAt(event)
    if (index >= 0) follow(index, event.nativeEvent.pageX - start.current!.left!)
  }
  return {
    ref,
    collapsable: false,
    onTouchStart(e: GestureResponderEvent) {
      if (start.current || !width) return
      const { pageX: x, pageY: y, identifier: id } = e.nativeEvent
      const origin = { x, y, id, dragging: false }
      start.current = origin
      ref.current?.measure((_x, _y, _w, _h, left, top) => {
        if (start.current !== origin) return
        const index = hit(x - left)
        if (index < 0) {
          start.current = null
          return
        }
        Object.assign(origin, { left, top })
        follow(index)
      })
    },
    onTouchEnd(e: GestureResponderEvent) {
      const origin = start.current
      if (origin && origin.id === e.nativeEvent.identifier && !origin.dragging) cancel()
    },
    onTouchCancel: cancel,
    onMoveShouldSetResponderCapture(e: GestureResponderEvent) {
      const origin = start.current
      if (!origin || origin.id !== e.nativeEvent.identifier || origin.left == null) return false
      const dx = Math.abs(e.nativeEvent.pageX - origin.x)
      return dx > 6 && dx > Math.abs(e.nativeEvent.pageY - origin.y)
    },
    onResponderGrant(e: GestureResponderEvent) {
      if (start.current) start.current.dragging = true
      drag(e)
    },
    onResponderMove: drag,
    onResponderRelease(e: GestureResponderEvent) {
      const index = indexAt(e)
      cancel()
      if (index >= 0) commit(index)
    },
    onResponderTerminate: cancel,
    onResponderTerminationRequest: () => false,
  }
}

export function Fold({ expanded, children }: { expanded: boolean; children: ReactNode }) {
  const [width, measure] = useState<number>()
  const reduced = useReducedMotion()
  const fraction = useSharedValue(Number(expanded))
  useEffect(() => {
    fraction.value = reduced ? Number(expanded) : withSpring(Number(expanded), leadingEdge)
  }, [expanded, reduced, fraction])
  const style = useAnimatedStyle(() => ({
    width: width === undefined ? undefined : Math.max(0, width * fraction.value),
    opacity: Math.max(0, Math.min(1, (fraction.value - 0.18) * 1.5)),
    transform: [{ scale: 0.72 + 0.28 * fraction.value }],
  }))
  return (
    <Animated.View
      style={[{ overflow: 'hidden', flexDirection: 'row' }, style]}
      pointerEvents={expanded ? 'auto' : 'none'}
      accessibilityElementsHidden={!expanded}
      importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}
    >
      <View
        style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}
        onLayout={({ nativeEvent }) => measure(nativeEvent.layout.width)}
      >
        {children}
      </View>
    </Animated.View>
  )
}
