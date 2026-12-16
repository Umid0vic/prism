import { PressRow } from './row.js'
import { ExpandableSheet, SystemForm } from './sheet.js'
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type RefObject,
  type ReactNode,
} from 'react'
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useAnimatedValue,
  useWindowDimensions,
} from 'react-native'
import { panelMotion, panelFrame, type Action, type Rect, type PanelKind } from '@prism-glass/core'
import { Glass, InsideSurface, useReducedMotion, useInvalidateGlass } from './surface.js'

export function useOverlay(_menu?: 'menu') {
  const [open, set] = useState(false)
  const anchorRef = useRef<View>(null)
  const close = () => set(false)
  return {
    trigger: { ref: anchorRef, accessibilityState: { expanded: open }, onPress: () => set(true) },
    panel: { open, onClose: close, anchorRef },
    close,
  }
}
export interface OverlayProps {
  open: boolean
  onClose: () => void
  label: string
  children: ReactNode
  anchorRef?: RefObject<View | null>
}
type Props = OverlayProps & { kind: PanelKind }
function Overlay(props: Props) {
  const [present, keep] = useState(props.open)
  useEffect(() => {
    if (props.open) keep(true)
  }, [props.open])
  return present || props.open ? <Panel {...props} keep={keep} /> : null
}
function Panel({
  open,
  label,
  onClose,
  anchorRef,
  kind,
  children,
  keep,
}: Props & { keep: (value: boolean) => void }) {
  const window = useWindowDimensions()
  const reduced = useReducedMotion()
  const invalidate = useInvalidateGlass()
  const progress = useAnimatedValue(0)
  const pull = useAnimatedValue(0)
  const [area, resize] = useState({ width: window.width, height: window.height })
  const [height, measure] = useState(0)
  const [source, anchor] = useState<Rect | null | undefined>(anchorRef?.current ? undefined : null)
  useEffect(() => {
    let live = true
    const node = anchorRef?.current
    node?.measureInWindow((x, y, width, height) => {
      if (live) anchor(width && height ? { x, y, width, height } : null)
    })
    return () => {
      live = false
    }
  }, [anchorRef, window.width, window.height])
  const tracks = panelMotion(kind, !!source, open)
  const ready = height > 0 && source !== undefined
  useEffect(() => {
    if (!ready && open) return
    if (reduced || !ready) {
      progress.setValue(Number(open))
      if (open) invalidate()
      if (!open) keep(false)
      return
    }
    const spring = Animated.spring(progress, {
      toValue: Number(open),
      stiffness: tracks.stiffness,
      damping: tracks.damping,
      mass: 1,
      useNativeDriver: true,
    })
    spring.start(({ finished }) => {
      if (!finished) return
      if (!open) keep(false)
      else invalidate?.()
    })
    return () => spring.stop()
  }, [open, progress, ready, reduced, keep, invalidate, tracks.stiffness, tracks.damping])
  const sheet = kind === 'sheet' || (kind === 'actions' && !anchorRef)
  const menu = kind === 'menu',
    alert = kind === 'alert'
  const compact = menu || alert || kind === 'actions'
  const top = Platform.OS === 'ios' ? 60 : 30
  const view = {
    x: 12,
    y: top,
    width: area.width - 24,
    height: Math.max(1, area.height - top - (sheet ? 10 : 34)),
  }
  const limit = sheet ? Math.min(view.height, area.height * 0.52) : view.height
  const width = Math.min(
    view.width,
    sheet ? 550 : menu ? 248 : alert ? 320 : kind === 'actions' ? 240 : kind === 'popover' ? 290 : 360,
  )
  const frame = panelFrame(kind, view, { width, height }, source ?? undefined)
  if (tracks.centered) {
    frame.dx = 0
    frame.dy = alert ? 12 : 22
    frame.sx = frame.sy = alert ? 0.9 : 0.93
  }
  const mix = (from: number, to: number, path = tracks.travelY) =>
    progress.interpolate({
      inputRange: tracks.input,
      outputRange: path.map((t) => from + (to - from) * t),
      extrapolate: 'clamp',
    })
  function rebound() {
    Animated.spring(pull, { toValue: 0, stiffness: 420, damping: 32, useNativeDriver: true }).start()
  }
  const handle =
    sheet &&
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, g) => {
        if (!reduced) pull.setValue(Math.max(0, g.dy))
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > Math.min(96, height * 0.3) || (g.dy > 12 && g.vy > 1)) onClose()
        rebound()
      },
      onPanResponderTerminate: rebound,
    })
  const reveal = progress.interpolate({
    inputRange: tracks.input,
    outputRange: tracks.reveal,
    extrapolate: 'clamp',
  })
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={{ flex: 1 }} onLayout={(e) => resize(e.nativeEvent.layout)}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { opacity: progress, backgroundColor: frame.anchored ? 'transparent' : '#060a213d' },
            ]}
          >
            <Pressable
              accessible={!alert}
              accessibilityLabel="Dismiss"
              accessibilityRole="button"
              style={StyleSheet.absoluteFill}
              onPress={alert ? undefined : onClose}
            />
          </Animated.View>
          <Animated.View
            onLayout={(e) => measure(e.nativeEvent.layout.height)}
            pointerEvents={open ? 'auto' : 'none'}
            accessibilityViewIsModal
            accessibilityElementsHidden={!open}
            importantForAccessibility={open ? 'yes' : 'no-hide-descendants'}
            onAccessibilityEscape={onClose}
            style={{
              position: 'absolute',
              top: frame.y,
              left: frame.x,
              width,
              maxHeight: limit,
              borderRadius: sheet ? 36 : alert ? 32 : 28,
              boxShadow: '0 12px 36px #03102242',
              opacity: progress.interpolate({
                inputRange: [0, tracks.centered ? 0.71 : 0.25, 1],
                outputRange: [0, 1, 1],
                extrapolate: 'clamp',
              }),
              transform: [
                { translateX: mix(frame.dx, 0, tracks.travelX) },
                { translateY: Animated.add(mix(frame.dy, 0), pull) },
                { scaleX: mix(frame.sx, 1, tracks.width) },
                { scaleY: mix(frame.sy, 1, tracks.height) },
              ],
            }}
          >
            {frame.pointer && (
              <View
                pointerEvents="none"
                style={[
                  s.pointer,
                  { left: frame.tip - 9 },
                  frame.pointer === 'top'
                    ? { top: -11, transform: [{ rotate: '180deg' }] }
                    : { bottom: -11 },
                ]}
              />
            )}
            <InsideSurface.Provider value={false}>
              <Glass
                mode="liquid"
                optics={{ blur: 16, depth: 0.76 }}
                tintColor="#101a32a6"
                radius={sheet ? 36 : alert ? 32 : 28}
                style={{ maxHeight: limit, padding: menu ? 6 : compact ? 16 : 20 }}
              >
                <Animated.View
                  style={{
                    flexShrink: 1,
                    gap: menu ? 0 : 12,
                    opacity: reveal,
                    transform: tracks.popup
                      ? [
                          { scaleX: mix(1.11, 1, tracks.reveal) },
                          { scaleY: mix(1.36, 1, tracks.reveal) },
                        ]
                      : undefined,
                  }}
                >
                  {handle && (
                    <View
                      {...handle.panHandlers}
                      style={{ height: 26, marginTop: -12, marginBottom: -10 }}
                    >
                      <View style={s.grip} />
                    </View>
                  )}
                  {!menu && (
                    <View style={s.heading}>
                      <Text
                        accessibilityRole={alert ? 'alert' : 'header'}
                        style={[
                          s.title,
                          compact && {
                            textAlign: alert ? 'left' : 'center',
                            marginTop: 6,
                            marginHorizontal: alert ? 14 : 0,
                            fontSize: 17,
                          },
                        ]}
                      >
                        {label}
                      </Text>
                      {!compact && (
                        <Pressable
                          accessibilityLabel="Close"
                          accessibilityRole="button"
                          onPress={onClose}
                          style={s.close}
                        >
                          <Text style={{ color: 'white', fontSize: 24 }}>×</Text>
                        </Pressable>
                      )}
                    </View>
                  )}
                  <ScrollView
                    accessibilityRole={menu ? 'menu' : undefined}
                    accessibilityLabel={label}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    contentContainerStyle={{ gap: menu ? 0 : 12 }}
                    style={{ flexGrow: 0 }}
                  >
                    <Arrival.Provider value={tracks.popup ? reveal : null}>{children}</Arrival.Provider>
                  </ScrollView>
                </Animated.View>
              </Glass>
            </InsideSurface.Provider>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

type EditorProps = OverlayProps & { onConfirm?: () => void; colorScheme?: 'light' | 'dark' }
export type SheetProps = EditorProps & { expandable?: boolean }
export function Sheet(props: SheetProps) {
  if (props.expandable) return <ExpandableSheet {...props} />
  return <Overlay {...props} kind="sheet" />
}
export type DialogProps = EditorProps & { form?: boolean }
export function Dialog(props: DialogProps) {
  if (props.form) {
    if (Platform.OS === 'ios') return <SystemForm {...props} />
    return <ExpandableSheet {...props} anchorRef={undefined} />
  }
  return <Overlay {...props} kind="dialog" />
}
export function Popover(props: OverlayProps) {
  return <Overlay {...props} kind="popover" />
}
const Arrival = createContext<Animated.AnimatedInterpolation<number> | null>(null)
function Command({
  index,
  children,
  pair = false,
}: {
  index: number
  children: ReactNode
  pair?: boolean
}) {
  const reveal = useContext(Arrival)
  const lag = Math.min(3, index) * 0.16
  const phase = reveal?.interpolate({
    inputRange: [lag / 1.5, (1 + lag) / 1.5],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  })
  return (
    <Animated.View
      style={[
        pair && { flexBasis: 108, flexGrow: 1 },
        phase && {
          opacity: phase,
          transform: [{ translateY: phase.interpolate({ inputRange: [0, 1], outputRange: [7, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  )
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
      {actions.map((a, i) => (
        <Command key={a.label} index={i}>
          {a.destructive && i > 0 && <View style={s.line} />}
          <PressRow
            accessibilityRole="menuitem"
            accessibilityLabel={a.label}
            accessibilityState={{ checked: a.checked, disabled: a.disabled }}
            disabled={a.disabled}
            onPress={() => {
              props.onClose()
              a.onPress()
            }}
            style={({ pressed }) => [
              s.item,
              {
                opacity: a.disabled ? 0.45 : 1,
                backgroundColor: pressed ? '#ffffff26' : 'transparent',
              },
            ]}
          >
            {checks && <Text style={[s.action, { width: 16 }]}>{a.checked ? '✓' : ''}</Text>}
            {a.icon}
            <Text style={[s.action, { flex: 1 }, a.destructive && { color: '#ff948c' }]}>
              {a.label}
            </Text>
          </PressRow>
        </Command>
      ))}
    </Overlay>
  )
}
function Choices({
  actions,
  cancelLabel = 'Cancel',
  message,
  kind,
  ...props
}: Commands & { message?: string; kind: 'alert' | 'actions' }) {
  const alert = kind === 'alert'
  const cancel = { label: cancelLabel, onPress: props.onClose }
  const pair = alert && actions.length === 1
  return (
    <Overlay {...props} kind={kind}>
      {message && <Text style={s.message}>{message}</Text>}
      <View
        style={{ gap: 8, flexDirection: pair ? 'row' : 'column', flexWrap: pair ? 'wrap' : 'nowrap' }}
      >
        {(alert
          ? [cancel, ...actions]
          : props.anchorRef && cancelLabel === 'Cancel'
            ? actions
            : [...actions, cancel]
        ).map((a: Action, i) => (
          <Command key={i} index={i} pair={pair}>
            <PressRow
              accessibilityRole="button"
              disabled={a.disabled}
              accessibilityState={{ disabled: a.disabled }}
              onPress={() => {
                if (a !== cancel) props.onClose()
                a.onPress()
              }}
              style={({ pressed }) => [
                s.choice,
                {
                  opacity: a.disabled ? 0.45 : pressed ? 0.72 : 1,
                  backgroundColor: a.destructive
                    ? '#ffffff21'
                    : alert && a !== cancel
                      ? '#007aff'
                      : '#ffffff21',
                },
              ]}
            >
              <Text
                style={[
                  s.action,
                  { textAlign: 'center', fontWeight: '600' },
                  a.destructive && { color: '#ff948c' },
                ]}
              >
                {a.label}
              </Text>
            </PressRow>
          </Command>
        ))}
      </View>
    </Overlay>
  )
}
export function ActionSheet(props: Commands) {
  return <Choices {...props} kind="actions" />
}
export function Alert(props: Commands & { message?: string }) {
  return <Choices {...props} kind="alert" />
}
const s = StyleSheet.create({
  pointer: {
    position: 'absolute',
    width: 0,
    height: 0,
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopWidth: 12,
    borderTopColor: '#273048',
  },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 19, fontWeight: '600', color: 'white', flex: 1 },
  grip: { width: 36, height: 5, borderRadius: 3, alignSelf: 'center', backgroundColor: '#fff6' },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff21',
  },
  item: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 22,
  },
  action: { color: 'white', fontSize: 17 },
  line: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#fff4',
    marginHorizontal: 12,
    marginVertical: 3,
  },
  choice: { minHeight: 46, padding: 10, borderRadius: 24, justifyContent: 'center' },
  message: { textAlign: 'left', fontSize: 15, color: '#fffd', marginHorizontal: 14, marginBottom: 8 },
})
