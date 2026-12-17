import {
  createContext,
  useLayoutEffect,
  useState,
  useCallback,
  useEffect,
  useRef,
  useMemo,
  type ReactNode,
} from 'react'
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
import {
  contactPose,
  buttonResponse,
  groupInset,
  type GlassGroupOptions,
  type GlassFace,
  type ButtonContact,
} from '@prism-glass/core'
import { useReducedMotion } from './motion.js'

type Point = { x: number; y: number; contact: number }
export const Lamp = createContext<SharedValue<Point | null> | null>(null)
type Contact = ButtonContact & { x: number; y: number }
export type FaceSignal = SharedValue<GlassFace>
type GroupState = {
  attract?: boolean
  register?: (signal: FaceSignal) => () => void
  touch: SharedValue<Contact | null>
  owner: { current: string | null }
}
export const Grouped = createContext<GroupState | null>(null)
export function Group({
  label,
  gap = 12,
  direction = 'row',
  attract = false,
  children,
  layer,
}: GlassGroupOptions & {
  attract?: boolean
  children: ReactNode
  layer?: (faces: FaceSignal[], lamp: SharedValue<Point | null>) => ReactNode
}) {
  const touch = useSharedValue<Contact | null>(null)
  const owner = useRef<string | null>(null)
  const [faces, setFaces] = useState<FaceSignal[]>([])
  // Only membership changes cause React updates. Each face owns its spring.
  const register = useCallback((signal: FaceSignal) => {
    setFaces((old) => [...old, signal])
    return () => setFaces((old) => old.filter((item) => item !== signal))
  }, [])
  const shared = !!layer
  const group = useMemo(
    () => ({ touch, owner, attract, register: shared ? register : undefined }),
    [touch, shared, register, attract],
  )
  const lamp = useDerivedValue(() => {
    const p = touch.value
    return p ? { x: p.x + groupInset, y: p.y + groupInset, contact: 1 } : null
  })
  return (
    <View
      accessibilityLabel={label}
      accessible={false}
      style={{ flexDirection: direction, gap, alignItems: 'center', alignSelf: 'center' }}
    >
      {faces.length > 0 && layer?.(faces, lamp)}
      <Grouped.Provider value={group}>{children}</Grouped.Provider>
    </View>
  )
}

export function SingleFace(props: Omit<React.ComponentProps<typeof ButtonFace>, 'group'>) {
  const touch = useSharedValue<Contact | null>(null)
  const owner = useRef<string | null>(null)
  const group = useMemo(() => ({ touch, owner }), [touch])
  return <ButtonFace {...props} group={group} />
}

export function ButtonFace({
  single,
  group,
  radius,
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
  radius?: number
  single?: 'card' | 'button'
  face: ViewProps['style']
  children: ReactNode
  ref?: React.Ref<View>
}) {
  const { touch, owner, attract } = group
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
  const response = useDerivedValue(() => {
    const p = inactive ? null : touch.value
    return single && p
      ? contactPose(cell.value.width, p.dx, p.dy, true, single === 'card')
      : buttonResponse(cell.value, p, attract)
  })
  const position = useDerivedValue(() => {
    const { x, y, sx, sy, light } = response.value
    return reduced
      ? [0, 0, 1, 1, 0]
      : withSpring([x, y, sx, sy, light], { stiffness: 480, damping: 32, mass: 1 })
  })
  const geometry = useDerivedValue<GlassFace>(() => {
    const [dx = 0, dy = 0, sx = 1, sy = 1, light = 0] = position.value
    const { x, y, width, height } = cell.value
    return {
      x: x + groupInset + dx + (width * (1 - sx)) / 2,
      y: y + groupInset + dy + (height * (1 - sy)) / 2,
      width: width * sx,
      height: height * sy,
      radius: radius ?? 999,
      light,
    }
  })
  useLayoutEffect(() => group.register?.(geometry), [group.register, geometry])
  const motion = useAnimatedStyle(() => {
    const [translateX = 0, translateY = 0, scaleX = 1, scaleY = 1] = position.value
    return { transform: [{ translateX }, { translateY }, { scaleX }, { scaleY }] }
  })
  const light = useDerivedValue(() => {
    const p = touch.value
    return !p || !response.value.light
      ? null
      : { x: p.x - cell.value.x, y: p.y - cell.value.y, contact: position.value[4] ?? 0 }
  })
  const glow = useAnimatedStyle(() => ({ opacity: (position.value[4] ?? 0) * 0.13 }))
  return (
    <Pressable
      pressRetentionOffset={attract ? 0 : undefined}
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
        {!single && !group.register && (
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { borderRadius: radius ?? 32, backgroundColor: 'white' },
              glow,
            ]}
          />
        )}
      </Animated.View>
    </Pressable>
  )
}
