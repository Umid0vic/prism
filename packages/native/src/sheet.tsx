import { useEffect, useState } from 'react'
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, {
  cancelAnimation,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { sheetGeometry, sheetMetrics, sheetTarget, type Rect } from '@prism-glass/core'
import type { SheetProps } from './overlay.js'
import { InsideSurface, SheetBackdrop, useReducedMotion } from './surface.js'

export function ExpandableSheet(props: SheetProps) {
  const [present, keep] = useState(props.open)
  useEffect(() => {
    if (props.open) keep(true)
  }, [props.open])
  if (!props.open && !present) return null
  return (
    <Modal transparent visible animationType="none" onRequestClose={props.onClose}>
      <GestureHandlerRootView style={styles.fill}>
        <SafeAreaProvider>
          <KeyboardAvoidingView
            style={styles.fill}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <Panel {...props} keep={keep} />
          </KeyboardAvoidingView>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </Modal>
  )
}

function Panel({
  open,
  label,
  children,
  onClose,
  onConfirm,
  anchorRef,
  keep,
}: SheetProps & { keep: (value: boolean) => void }) {
  const window = useWindowDimensions()
  const safe = useSafeAreaInsets()
  const reduced = useReducedMotion()
  const [area, resize] = useState({ width: window.width, height: window.height })
  const [source, anchor] = useState<Rect | null | undefined>(anchorRef?.current ? undefined : null)
  useEffect(() => {
    let live = true
    anchorRef?.current?.measureInWindow((x, y, width, height) => {
      if (live) anchor(width && height ? { x, y, width, height } : null)
    })
    return () => {
      live = false
    }
  }, [anchorRef, window.width, window.height])

  const { width, height } = area
  const metrics = sheetMetrics(width - safe.left - safe.right, height, Math.max(12, safe.top))
  const center = (width + safe.left - safe.right) / 2
  const progress = useSharedValue(0)
  const lift = useSharedValue(0)
  const [large, announce] = useState(false)
  const target = useSharedValue(Number(large))
  const ready = source !== undefined
  useEffect(() => {
    if (!ready && open) return
    if (!open) cancelAnimation(lift)
    if (reduced || !ready) {
      progress.value = Number(open)
      if (!open) keep(false)
      return
    }
    progress.value = withSpring(Number(open), { stiffness: 520, damping: 35, mass: 1 }, (finished) => {
      if (finished && !open) scheduleOnRN(keep, false)
    })
    return () => cancelAnimation(progress)
  }, [open, ready, progress, reduced, keep, lift])
  useEffect(() => {
    lift.value = target.value * metrics.travel
  }, [metrics.travel, target, lift, reduced])

  function settle(next: number, velocity = 0) {
    'worklet'
    if (next !== target.value) {
      target.value = next
      scheduleOnRN(announce, next === 1)
    }
    const end = next * metrics.travel
    lift.value = reduced
      ? end
      : withSpring(end, {
          velocity: Math.max(-1800, Math.min(1800, velocity)),
          stiffness: 420,
          damping: 39,
          mass: 1,
          overshootClamping: true,
        })
  }
  const scrollY = useSharedValue(0)
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y
  })
  const scroll = Gesture.Native()
  const start = useSharedValue({ x: 0, y: 0, lift: 0, body: false, scroll: false })
  const dragging = useSharedValue(false)
  // Decide ownership before either recognizer moves. A list gesture stays
  // with the list until release, even if it reaches its first row.
  const pan = Gesture.Pan()
    .manualActivation(true)
    .blocksExternalGesture(scroll)
    .onTouchesDown((e, state) => {
      const touch = e.allTouches[0]
      if (!touch || e.numberOfTouches !== 1) {
        state.fail()
        return
      }
      start.value = {
        x: touch.absoluteX,
        y: touch.absoluteY,
        lift: lift.value,
        body: touch.y > 70,
        scroll: scrollY.value > 0.5,
      }
    })
    .onTouchesMove((e, state) => {
      const t = e.allTouches[0]
      if (!t || dragging.value) return
      const p = start.value
      const dx = t.absoluteX - p.x,
        dy = t.absoluteY - p.y
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return
      if (
        Math.abs(dx) > Math.abs(dy) ||
        (p.body && (p.scroll || (dy < 0 && lift.value >= metrics.travel - 1)))
      )
        state.fail()
      else state.activate()
    })
    .onStart(() => {
      cancelAnimation(lift)
      start.value = { ...start.value, lift: lift.value }
      dragging.value = true
    })
    .onUpdate((e) => {
      lift.value = Math.min(metrics.travel, start.value.lift + start.value.y - e.absoluteY)
    })
    .onFinalize((e, success) => {
      if (!dragging.value) return
      dragging.value = false
      const velocity = success ? -e.velocityY : 0
      const next = success ? sheetTarget(lift.value, velocity, metrics) : target.value
      if (next < 0) scheduleOnRN(onClose)
      else settle(next, velocity)
    })
  const geometry = useDerivedValue(() => sheetGeometry(metrics, lift.value))
  const bounds = useDerivedValue(() => {
    const box = geometry.value
    return {
      x: center - box.width / 2,
      y: height - box.height - box.bottom,
      width: box.width,
      height: box.height,
    }
  })
  // Stop shader updates once the opaque fill covers the whole canvas.
  const sample = useDerivedValue(() => (geometry.value.opacity === 1 ? null : bounds.value))
  const frame = useAnimatedStyle(() => {
    const b = bounds.value,
      rest = 1 - progress.value
    const dx = source ? source.x + source.width / 2 - center : 0
    const dy = source ? source.y + source.height / 2 - b.y - b.height / 2 : b.height + 48
    const radius = 36 * (1 - geometry.value.opacity)
    return {
      borderBottomLeftRadius: radius,
      borderBottomRightRadius: radius,
      left: b.x,
      top: b.y,
      width: b.width,
      height: b.height,
      opacity: Math.min(1, progress.value * 4),
      transform: [
        { translateX: dx * rest },
        { translateY: dy * rest },
        { scaleX: source ? 1 + (source.width / b.width - 1) * rest : 1 },
        { scaleY: source ? 1 + (source.height / b.height - 1) * rest : 1 },
      ],
    }
  })
  const dim = useAnimatedStyle(() => ({ opacity: progress.value }))
  const reveal = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, progress.value * 1.6 - 0.42)),
  }))
  const tint = useAnimatedStyle(() => ({ opacity: 0.52 + 0.48 * geometry.value.opacity }))
  return (
    <View style={styles.fill} onLayout={(e) => resize(e.nativeEvent.layout)}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#060a212c' }, dim]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          onPress={onClose}
        />
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View
          style={[styles.panel, frame]}
          pointerEvents={open ? 'auto' : 'none'}
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
        >
          <InsideSurface.Provider value={false}>
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <SheetBackdrop bounds={sample} width={metrics.width} height={metrics.large} />
              <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#1c1c1e' }, tint]} />
            </View>
          </InsideSurface.Provider>
          <InsideSurface.Provider value={true}>
            <Animated.View style={[styles.fill, reveal]}>
              <View style={styles.header}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  onPress={onClose}
                  style={styles.control}
                >
                  <Text style={styles.glyph}>×</Text>
                </Pressable>
                <Pressable
                  style={styles.handle}
                  accessibilityRole="button"
                  accessibilityLabel={large ? 'Collapse sheet' : 'Expand sheet'}
                  accessibilityState={{ expanded: large }}
                  onPress={() => settle(large ? 0 : 1)}
                  accessibilityActions={[
                    { name: 'increment', label: 'Expand' },
                    { name: 'decrement', label: 'Collapse' },
                    { name: 'escape', label: 'Close' },
                  ]}
                  onAccessibilityAction={({ nativeEvent: { actionName } }) => {
                    if (actionName === 'escape') onClose()
                    else if (actionName === 'increment' || actionName === 'decrement')
                      settle(actionName === 'increment' ? 1 : 0)
                  }}
                >
                  <View style={styles.grip} />
                  <Text style={styles.title} numberOfLines={1}>
                    {label}
                  </Text>
                </Pressable>
                {onConfirm ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Done"
                    onPress={onConfirm}
                    style={[styles.control, { backgroundColor: '#007aff' }]}
                  >
                    <Text style={styles.glyph}>✓</Text>
                  </Pressable>
                ) : (
                  <View style={{ width: 44 }} />
                )}
              </View>
              <GestureDetector gesture={scroll}>
                <Animated.ScrollView
                  style={styles.fill}
                  onScroll={onScroll}
                  scrollEventThrottle={16}
                  bounces={false}
                  overScrollMode="never"
                  accessibilityLabel={label}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                  contentContainerStyle={{
                    paddingHorizontal: 16,
                    paddingTop: 30,
                    paddingBottom: Math.max(20, safe.bottom),
                    gap: 10,
                  }}
                >
                  {children}
                </Animated.ScrollView>
              </GestureDetector>
            </Animated.View>
          </InsideSurface.Provider>
        </Animated.View>
      </GestureDetector>
    </View>
  )
}
const styles = StyleSheet.create({
  fill: { flex: 1 },
  panel: {
    position: 'absolute',
    overflow: 'hidden',
    borderRadius: 36,
    borderCurve: 'continuous',
    boxShadow: '0 10px 32px #0003',
  },
  header: { height: 70, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center' },
  handle: { flex: 1, height: 70, alignItems: 'center', justifyContent: 'center' },
  grip: {
    position: 'absolute',
    top: 6,
    height: 4,
    width: 58,
    borderRadius: 2,
    backgroundColor: '#ffffff59',
  },
  title: { fontSize: 17, fontWeight: '600', color: 'white', paddingHorizontal: 6 },
  control: {
    height: 44,
    width: 44,
    backgroundColor: '#ffffff24',
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontSize: 24, color: 'white' },
})
