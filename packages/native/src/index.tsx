import { useContext, useEffect, useRef, type ReactNode } from 'react'
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Switch as Toggle,
  Text,
  TextInput,
  View,
  type PressableProps,
  type TextInputProps,
  type ViewProps,
} from 'react-native'
import NativeSlider from '@react-native-community/slider'
import { clamp } from '@prism-glass/core'
import { InsideSurface, Glass, useReducedMotion, type GlassProps } from './surface.js'
export {
  Glass,
  GlassScene,
  Card,
  useInvalidateGlass,
  useReducedMotion,
  type SceneProps,
  type GlassProps,
} from './surface.js'
export { defaults, type Optics } from '@prism-glass/core'

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  children: ReactNode
  style?: ViewProps['style']
}
export function Button({ children, style, onPressIn, onPressOut, disabled, ...props }: ButtonProps) {
  const inside = useContext(InsideSurface)
  const scale = useRef(new Animated.Value(1)).current
  const reduced = useReducedMotion()
  const animate = (toValue: number) => {
    if (reduced) {
      scale.setValue(1)
      return
    }
    Animated.spring(scale, {
      toValue,
      damping: 20,
      stiffness: 380,
      mass: 0.9,
      useNativeDriver: true,
    }).start()
  }
  return (
    <Animated.View style={{ transform: [{ scale }], opacity: disabled ? 0.5 : 1 }}>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        {...props}
        style={[s.button, style]}
        onPressIn={(e) => {
          animate(0.91)
          onPressIn?.(e)
        }}
        onPressOut={(e) => {
          animate(1)
          onPressOut?.(e)
        }}
      >
        {!inside && <Glass pointerEvents="none" radius={32} style={StyleSheet.absoluteFill} />}
        {typeof children === 'string' ? <Text style={s.text}>{children}</Text> : children}
      </Pressable>
    </Animated.View>
  )
}
export function IconButton(props: ButtonProps & { accessibilityLabel: string }) {
  return <Button {...props} style={[{ width: 44, height: 44, paddingHorizontal: 0 }, props.style]} />
}
export function TextField({ style, ...props }: TextInputProps) {
  return <TextInput placeholderTextColor="#ffffffac" {...props} style={[s.text, s.field, style]} />
}
interface Field<T> {
  label: string
  value: T
  onChange: (v: T) => void
  disabled?: boolean
}
export function Switch({ label, value, onChange, disabled }: Field<boolean>) {
  return (
    <Toggle
      accessibilityLabel={label}
      value={value}
      onValueChange={onChange}
      disabled={disabled}
      trackColor={{ true: '#31ca70', false: '#ffffff55' }}
    />
  )
}
export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  disabled,
}: Field<number> & { min?: number; max?: number; step?: number }) {
  return (
    <NativeSlider
      accessibilityLabel={label}
      value={value}
      disabled={disabled}
      minimumValue={min}
      maximumValue={max}
      step={step}
      onValueChange={onChange}
      thumbTintColor="white"
      minimumTrackTintColor="white"
      maximumTrackTintColor="#ffffff55"
      style={{ width: '100%', height: 34 }}
    />
  )
}
export interface Item<T extends string> {
  value: T
  label: string
  icon?: ReactNode
  disabled?: boolean
}
export interface Selection<T extends string> extends Field<T> {
  items: readonly Item<T>[]
  style?: ViewProps['style']
}
function Choices<T extends string>({
  items,
  label,
  value,
  onChange,
  style,
  disabled,
  kind,
}: Selection<T> & { kind: 'segment' | 'tab' | 'dock' }) {
  const row = items.map((item) => (
    <Button
      key={item.value}
      disabled={disabled || item.disabled}
      accessibilityRole="tab"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: item.value === value }}
      style={[s.item, item.value === value && s.selected]}
      onPress={() => onChange(item.value)}
    >
      {item.icon}
      {kind === 'dock' && item.icon ? null : <Text style={s.small}>{item.label}</Text>}
    </Button>
  ))
  return kind === 'segment' ? (
    <InsideSurface.Provider value={true}>
      <View accessibilityLabel={label} style={[s.row, { backgroundColor: '#14162d4d' }, style]}>
        {row}
      </View>
    </InsideSurface.Provider>
  ) : (
    <Glass accessibilityLabel={label} radius={32} style={[s.row, style]}>
      {row}
    </Glass>
  )
}
export function Dock<T extends string>(props: Selection<T>) {
  return <Choices {...props} kind="dock" />
}
export function TabBar<T extends string>(props: Selection<T>) {
  return <Choices {...props} kind="tab" />
}
export function SegmentedControl<T extends string>(props: Selection<T>) {
  return <Choices {...props} kind="segment" />
}
export function Progress({ label, value }: { label: string; value: number }) {
  return (
    <View
      accessibilityLabel={label}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamp(value) * 100) }}
      style={s.rail}
    >
      <View style={{ height: 6, width: `${clamp(value) * 100}%`, backgroundColor: 'white' }} />
    </View>
  )
}
export function Badge({ children }: { children: string }) {
  return <Text style={[s.small, s.badge]}>{children}</Text>
}
export function Toast({
  children,
  onDismiss,
  duration = 3200,
  style,
  ...rest
}: GlassProps & { onDismiss?: () => void; duration?: number }) {
  useEffect(() => {
    if (duration && onDismiss) {
      const id = setTimeout(onDismiss, duration)
      return () => clearTimeout(id)
    }
  }, [onDismiss, duration])
  return (
    <Glass accessibilityLiveRegion="polite" style={[{ padding: 16 }, style]} {...rest}>
      {typeof children === 'string' ? <Text style={s.text}>{children}</Text> : children}
    </Glass>
  )
}
export interface OverlayProps {
  label: string
  open: boolean
  onClose: () => void
  children: ReactNode
}
function Overlay({ label, open, onClose, children, sheet }: OverlayProps & { sheet?: boolean }) {
  const reduced = useReducedMotion()
  return (
    <Modal
      visible={open}
      transparent
      animationType={reduced ? 'none' : sheet ? 'slide' : 'fade'}
      onRequestClose={onClose}
    >
      <View style={[s.scrim, { justifyContent: sheet ? 'flex-end' : 'center' }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
        />
        <Glass
          mode="system"
          accessibilityViewIsModal
          accessibilityLabel={label}
          tintColor="#181a35a8"
          style={s.panel}
        >
          <View style={s.heading}>
            <Text style={[s.text, { fontSize: 19 }]}>{label}</Text>
            <IconButton accessibilityLabel="Close" onPress={onClose}>
              ×
            </IconButton>
          </View>
          {children}
        </Glass>
      </View>
    </Modal>
  )
}
export function Sheet(props: OverlayProps) {
  return <Overlay {...props} sheet />
}
export function Dialog(props: OverlayProps) {
  return <Overlay {...props} />
}
const s = StyleSheet.create({
  text: { color: 'white', fontSize: 16, fontWeight: '600' },
  small: { color: 'white', fontSize: 13, fontWeight: '500' },
  button: {
    backgroundColor: '#ffffff27',
    borderWidth: 1,
    borderColor: '#ffffff45',
    borderRadius: 32,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  field: {
    backgroundColor: '#14162d55',
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 46,
    fontWeight: '400',
  },
  row: {
    alignSelf: 'center',
    borderRadius: 32,
    padding: 5,
    gap: 3,
    alignItems: 'center',
    flexDirection: 'row',
  },
  item: {
    backgroundColor: 'transparent',
    gap: 3,
    borderWidth: 0,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  selected: { backgroundColor: '#ffffff44' },
  rail: { height: 6, backgroundColor: '#ffffff40', borderRadius: 4, overflow: 'hidden' },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#ffffff33',
    borderRadius: 16,
    overflow: 'hidden',
    alignSelf: 'flex-start',
  },
  scrim: { flex: 1, paddingHorizontal: 16, paddingVertical: 40, backgroundColor: '#0f112c66' },
  panel: { width: '100%', maxWidth: 550, alignSelf: 'center', padding: 22, gap: 16 },
  heading: { alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row' },
})
