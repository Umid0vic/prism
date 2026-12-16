import { createContext, useEffect, useState } from 'react'
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  useColorScheme,
} from 'react-native'
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect'
import { useSolid } from './motion.js'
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
import {
  formMetrics,
  sheetGeometry,
  sheetLift,
  sheetMetrics,
  sheetTarget,
  type Rect,
} from '@prism-glass/core'
import type { DialogProps, SheetProps } from './overlay.js'
import { InsideSurface, SheetBackdrop, useReducedMotion } from './surface.js'

type Props = SheetProps & DialogProps
export const LightForm = createContext(false)

function usePanelScroll() {
  const scrollY = useSharedValue(0)
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y
  })
  return { scrollY, onScroll }
}

function usePanelLight(scheme: Props['colorScheme']) {
  const system = useColorScheme()
  return (scheme ?? system) === 'light'
}

function headerHeight(form: boolean | undefined, width: number, height: number) {
  return form ? (width > height && height < 500 ? 94 : 74) : 70
}

// UIKit owns presentation, rotation, interactive dismissal and the scroll handoff.
export function SystemForm(props: DialogProps) {
  const reduced = useReducedMotion()
  return (
    <Modal
      visible={props.open}
      presentationStyle="formSheet"
      allowSwipeDismissal
      animationType={reduced ? 'none' : 'slide'}
      onRequestClose={props.onClose}
      supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
    >
      <SafeAreaProvider>
        <InsideSurface.Provider value={true}>
          <FormContents {...props} />
        </InsideSurface.Provider>
      </SafeAreaProvider>
    </Modal>
  )
}

// Keep the offset inside the modal. A fresh scroll view starts at zero
// even when its previous instance closed partway through the list.
function FormContents(props: DialogProps) {
  const list = usePanelScroll()
  const light = usePanelLight(props.colorScheme)
  return <Contents {...props} {...list} light={light} />
}

export function ExpandableSheet(props: Props) {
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
  form,
  label,
  children,
  onClose,
  onConfirm,
  colorScheme,
  anchorRef,
  keep,
}: Props & { keep: (value: boolean) => void }) {
  const light = usePanelLight(colorScheme)
  const solid = useSolid()
  const window = useWindowDimensions()
  const header = headerHeight(form, window.width, window.height)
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
  const metrics = (form ? formMetrics : sheetMetrics)(
    width - safe.left - safe.right,
    height,
    Math.max(12, safe.top),
  )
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
    progress.value = withSpring(
      Number(open),
      { stiffness: 520, damping: form ? 45 : 35, mass: 1 },
      (finished) => {
        if (finished && !open) scheduleOnRN(keep, false)
      },
    )
    return () => cancelAnimation(progress)
  }, [open, ready, progress, reduced, keep, lift, form])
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
  const { scrollY, onScroll } = usePanelScroll()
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
        body: touch.y > header,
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
      lift.value = sheetLift(metrics, start.value.lift, e.absoluteY - start.value.y, true)
    })
    .onFinalize((e, success) => {
      if (!dragging.value) return
      dragging.value = false
      const velocity = success ? -e.velocityY : 0
      const next = success ? sheetTarget(lift.value, velocity, metrics) : target.value
      if (next < 0) scheduleOnRN(onClose)
      else settle(next, velocity)
    })
  const geometry = useDerivedValue(() => sheetGeometry(metrics, form ? 0 : lift.value))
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
    const dy = source
      ? source.y + source.height / 2 - b.y - b.height / 2
      : b.height + (form ? metrics.inset : 0) + 48
    const radius = form && metrics.inset ? 36 : 36 * (1 - geometry.value.opacity)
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
        { translateY: dy * rest - (form ? lift.value : 0) },
        { scaleX: source ? 1 + (source.width / b.width - 1) * rest : 1 },
        { scaleY: source ? 1 + (source.height / b.height - 1) * rest : 1 },
      ],
    }
  })
  const dim = useAnimatedStyle(() => ({ opacity: progress.value }))
  const reveal = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, progress.value * 1.6 - 0.42)),
  }))
  const tint = useAnimatedStyle(() => ({ opacity: 0.32 + 0.68 * geometry.value.opacity }))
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
          {!form && (
            <InsideSurface.Provider value={false}>
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                {!solid && (
                  <SheetBackdrop bounds={sample} width={metrics.width} height={metrics.large} />
                )}
                <Animated.View
                  style={[
                    StyleSheet.absoluteFill,
                    { backgroundColor: light ? '#f2f2f7' : '#1c1c1e' },
                    !solid && tint,
                  ]}
                />
              </View>
            </InsideSurface.Provider>
          )}
          <InsideSurface.Provider value={true}>
            <Animated.View style={[styles.fill, !form && reveal]}>
              <Contents
                {...{
                  form,
                  label,
                  onClose,
                  onConfirm,
                  scroll,
                  scrollY,
                  onScroll,
                  light,
                  large,
                  settle,
                  children,
                }}
              />
            </Animated.View>
          </InsideSurface.Provider>
        </Animated.View>
      </GestureDetector>
    </View>
  )
}
function Contents({
  form,
  label,
  onClose,
  onConfirm,
  children,
  scroll,
  onScroll,
  scrollY,
  light,
  large,
  settle,
}: Pick<Props, 'form' | 'label' | 'onClose' | 'onConfirm' | 'children'> &
  ReturnType<typeof usePanelScroll> & {
    scroll?: ReturnType<typeof Gesture.Native>
    light: boolean
    large?: boolean
    settle?: (next: number) => void
  }) {
  const safe = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const landscape = width > height && height < 500
  const header = headerHeight(form, width, height)
  const solid = useSolid()
  const gap = form && landscape ? 20 : form ? 30 : 34
  // Fade in before the first row reaches the controls. The same offset
  // decides whether a downward gesture belongs to the list.
  const edge = useAnimatedStyle(() => ({
    opacity: solid ? 1 : Math.min(1, Math.max(0, scrollY.value / gap)),
  }))
  const glass = Platform.OS === 'ios' && isGlassEffectAPIAvailable() && isLiquidGlassAvailable()
  const wash = light ? '#ffffff' : '#29292b'
  const list = (
    <Animated.ScrollView
      style={styles.fill}
      onScroll={onScroll}
      scrollEventThrottle={16}
      scrollIndicatorInsets={{ top: header }}
      bounces={false}
      overScrollMode="never"
      accessibilityLabel={label}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets={form && Platform.OS === 'ios'}
      keyboardDismissMode={form && Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: header + gap,
        paddingBottom: Math.max(20, safe.bottom),
        gap: 10,
      }}
    >
      {children}
    </Animated.ScrollView>
  )
  return (
    <LightForm.Provider value={light}>
      <View
        style={[
          styles.fill,
          form && {
            backgroundColor: light ? '#f2f2f7' : '#1c1c1e',
            ...(Platform.OS === 'ios' && {
              paddingLeft: safe.left,
              paddingRight: safe.right,
              paddingTop: safe.top,
            }),
          },
        ]}
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
      >
        <View style={[styles.header, { height: header, marginBottom: -header }]}>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, edge]}
          >
            {solid ? (
              <View style={[styles.fill, { backgroundColor: light ? '#f2f2f7' : '#1c1c1e' }]} />
            ) : (
              <>
                {/* Keep the refractive rim outside the header. */}
                {glass && (
                  <GlassView
                    glassEffectStyle="clear"
                    colorScheme={light ? 'light' : 'dark'}
                    style={{ position: 'absolute', inset: -12 }}
                  />
                )}
                <View
                  style={[
                    styles.fill,
                    {
                      backgroundColor: wash + 'cf',
                      experimental_backgroundImage: `linear-gradient(to bottom, ${wash}d8, ${wash}b5 65%, ${wash}00)`,
                    },
                  ]}
                />
              </>
            )}
          </Animated.View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={onClose}
            style={[styles.control, light && styles.lightControl]}
          >
            <Text style={[styles.glyph, light && styles.ink]}>×</Text>
          </Pressable>
          {form ? (
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              style={[styles.title, styles.formTitle, light && styles.ink]}
            >
              {label}
            </Text>
          ) : (
            <Pressable
              style={styles.handle}
              accessibilityRole="button"
              accessibilityLabel={large ? 'Collapse sheet' : 'Expand sheet'}
              accessibilityState={{ expanded: large }}
              onPress={() => settle?.(large ? 0 : 1)}
              accessibilityActions={[
                { name: 'increment', label: 'Expand' },
                { name: 'decrement', label: 'Collapse' },
                { name: 'escape', label: 'Close' },
              ]}
              onAccessibilityAction={({ nativeEvent: { actionName } }) => {
                if (actionName === 'escape') onClose()
                else if (actionName === 'increment' || actionName === 'decrement')
                  settle?.(actionName === 'increment' ? 1 : 0)
              }}
            >
              <View style={[styles.grip, light && { backgroundColor: '#3c3c434d' }]} />
              <Text style={[styles.title, light && styles.ink]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          )}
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

        {scroll ? <GestureDetector gesture={scroll}>{list}</GestureDetector> : list}
      </View>
    </LightForm.Provider>
  )
}
const styles = StyleSheet.create({
  fill: { flex: 1 },
  formTitle: { flex: 1, textAlign: 'center' },
  ink: { color: '#111' },
  lightControl: {
    backgroundColor: '#ffffffaa',
    boxShadow: '0 1px 5px #0001',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#0002',
  },
  panel: {
    position: 'absolute',
    overflow: 'hidden',
    borderRadius: 36,
    borderCurve: 'continuous',
    boxShadow: '0 10px 32px #0003',
  },
  header: { zIndex: 1, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center' },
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
