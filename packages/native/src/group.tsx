import { createContext, useEffect, useRef, useMemo, type ReactNode } from 'react'
import {
  Pressable,
  View,
  StyleSheet,
  type ViewProps,
  type LayoutRectangle,
  type GestureResponderEvent,
  type PressableProps,
} from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  useDerivedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated'
import { buttonResponse, type ButtonContact } from '@prism-glass/core'
import { useReducedMotion } from './motion.js'

type Point = { x: number; y: number; contact: number }
export const Lamp = createContext<SharedValue<Point | null> | null>(null)
type Contact = ButtonContact & { x: number; y: number }
type GroupState = { touch: SharedValue<Contact | null>; owner: { current: string | null } }
export const Grouped = createContext<GroupState | null>(null)
export function ButtonGroup({ label, children }: { label: string; children: ReactNode }) {
  const touch = useSharedValue<Contact | null>(null)
  const owner = useRef<string | null>(null)
  const group = useMemo(() => ({ touch, owner }), [touch])
  return (
    <View
      accessibilityLabel={label}
      accessible={false}
      style={{ flexDirection: 'row', gap: 12, alignItems: 'center', alignSelf: 'center' }}
    >
      <Grouped.Provider value={group}>{children}</Grouped.Provider>
    </View>
  )
}

export function ButtonFace({
  group,
  face,
  children,
  disabled,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  onTouchCancel,
  onLayout,
  ...props
}: PressableProps & {
  group: GroupState
  face: ViewProps['style']
  children: ReactNode
  ref?: React.Ref<View>
}) {
  const { touch, owner } = group
  const reduced = useReducedMotion()
  const cell = useSharedValue<LayoutRectangle>({ x: 0, y: 0, width: 0, height: 0 })
  const rect = useRef<LayoutRectangle | null>(null)
  const start = useRef<{ id: string; x: number; y: number; localX: number; localY: number } | null>(
    null,
  )
  function point(e: GestureResponderEvent, first = false) {
    const source = rect.current
    if (!source || disabled || reduced) return
    const { pageX, pageY, identifier, locationX, locationY } = e.nativeEvent
    if (first && owner.current == null) {
      owner.current = identifier
      start.current = { id: identifier, x: pageX, y: pageY, localX: locationX, localY: locationY }
    }
    const origin = start.current
    if (!origin || origin.id !== identifier || owner.current !== identifier) return
    const dx = pageX - origin.x,
      dy = pageY - origin.y
    touch.value = {
      source,
      dx,
      dy,
      x: source.x + origin.localX + dx,
      y: source.y + origin.localY + dy,
      pressed: true,
    }
  }
  function release(id?: string) {
    if (!start.current || (id != null && id !== start.current.id)) return
    start.current = null
    owner.current = null
    touch.value = null
  }
  const inactive = !!disabled || reduced
  useEffect(() => {
    if (inactive) release()
    return () => release()
  }, [inactive, group])
  const response = useDerivedValue(() => buttonResponse(cell.value, inactive ? null : touch.value))
  const motion = useAnimatedStyle(() => {
    const { x, y, sx, sy } = response.value
    const config = { stiffness: 480, damping: 32, mass: 1 }
    return {
      transform: [
        { translateX: reduced ? 0 : withSpring(x, config) },
        { translateY: reduced ? 0 : withSpring(y, config) },
        { scaleX: reduced ? 1 : withSpring(sx, config) },
        { scaleY: reduced ? 1 : withSpring(sy, config) },
      ],
    }
  })
  const light = useDerivedValue(() => {
    const p = touch.value
    return !p || !response.value.light
      ? null
      : { x: p.x - cell.value.x, y: p.y - cell.value.y, contact: response.value.light }
  })
  const glow = useAnimatedStyle(() => ({ opacity: response.value.light * 0.13 }))
  return (
    <Pressable
      {...props}
      disabled={disabled}
      accessibilityRole={props.accessibilityRole ?? 'button'}
      onLayout={(e) => {
        cell.value = rect.current = e.nativeEvent.layout
        onLayout?.(e)
      }}
      onTouchStart={(e) => {
        point(e, true)
        onTouchStart?.(e)
      }}
      onTouchMove={(e) => {
        point(e)
        onTouchMove?.(e)
      }}
      onTouchEnd={(e) => {
        release(e.nativeEvent.identifier)
        onTouchEnd?.(e)
      }}
      onTouchCancel={(e) => {
        release()
        onTouchCancel?.(e)
      }}
    >
      <Animated.View pointerEvents="none" style={[face, motion, { opacity: disabled ? 0.5 : 1 }]}>
        <Lamp.Provider value={light}>
          <Grouped.Provider value={null}>{children}</Grouped.Provider>
        </Lamp.Provider>
        <Animated.View
          style={[StyleSheet.absoluteFill, { borderRadius: 32, backgroundColor: 'white' }, glow]}
        />
      </Animated.View>
    </Pressable>
  )
}
