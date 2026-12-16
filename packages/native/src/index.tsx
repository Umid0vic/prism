import { Children, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  I18nManager,
  ScrollView,
  Text,
  TextInput,
  View,
  type PressableProps,
  type TextInputProps,
  type ViewProps,
  type LayoutRectangle,
} from 'react-native'
import { ToolPress, Fold, useLiquid, Highlight, FluidItem, useScrub } from './liquid.js'
import { useSpring } from './motion.js'
import type { Field } from './inputs.js'
export { Slider, Switch } from './inputs.js'
import { clamp, range, type RangeOptions, type Action, type ButtonVariant } from '@prism-glass/core'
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
export {
  defaults,
  type Optics,
  type Material,
  type ButtonVariant,
  type Action,
} from '@prism-glass/core'

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  children: ReactNode
  variant?: ButtonVariant
  material?: GlassProps['material']
  mode?: GlassProps['mode']
  style?: ViewProps['style']
}
export function Button({
  variant = 'glass',
  material,
  mode,
  children,
  style,
  onPressIn,
  onPressOut,
  disabled,
  ...props
}: ButtonProps) {
  const inside = useContext(InsideSurface)
  const toolbar = useContext(ToolPress)
  const bounds = useRef<LayoutRectangle | null>(null)
  const [pressed, press] = useState(false)
  const lift = variant === 'glass' && !inside
  const scale = useSpring(pressed ? (lift ? 1.07 : 0.95) : 1, false, 1)
  return (
    <Animated.View
      onLayout={
        toolbar
          ? (e) => {
              bounds.current = e.nativeEvent.layout
            }
          : undefined
      }
      style={{ transform: [{ scale }], opacity: disabled ? 0.5 : 1 }}
    >
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        {...props}
        style={[
          s.button,
          variant === 'plain' && s.plain,
          variant === 'prominent' && s.prominent,
          variant === 'destructive' && s.destructive,
          pressed && { opacity: 0.82 },
          style,
        ]}
        onPressIn={(e) => {
          toolbar?.(bounds.current)
          press(true)
          onPressIn?.(e)
        }}
        onPressOut={(e) => {
          toolbar?.(null)
          press(false)
          onPressOut?.(e)
        }}
      >
        {!inside && variant !== 'plain' && (
          <Glass
            pointerEvents="none"
            material={material}
            mode={mode}
            tintColor={
              variant === 'prominent'
                ? '#007affd9'
                : variant === 'destructive'
                  ? '#dc2922de'
                  : undefined
            }
            radius={32}
            style={StyleSheet.absoluteFill}
          />
        )}
        {typeof children === 'string' ? <Text style={s.text}>{children}</Text> : children}
      </Pressable>
    </Animated.View>
  )
}
export function IconButton(props: ButtonProps & { accessibilityLabel: string }) {
  return (
    <Button
      variant={useContext(InsideSurface) ? 'plain' : 'glass'}
      {...props}
      style={[{ width: 44, height: 44, paddingHorizontal: 0 }, props.style]}
    />
  )
}

export function TextField({ style, onFocus, onBlur, ...props }: TextInputProps) {
  const [focused, focus] = useState(false)
  return (
    <TextInput
      placeholderTextColor="#ffffffb8"
      selectionColor="#80caff"
      {...props}
      style={[s.text, s.field, focused && s.focus, props.editable === false && { opacity: 0.5 }, style]}
      onFocus={(e) => {
        focus(true)
        onFocus?.(e)
      }}
      onBlur={(e) => {
        focus(false)
        onBlur?.(e)
      }}
    />
  )
}
export function SearchField({
  label,
  value,
  onChange,
  disabled,
  placeholder = 'Search',
  clearLabel = 'Clear search',
}: Field<string> & { placeholder?: string; clearLabel?: string }) {
  const ref = useRef<TextInput>(null)
  const [focused, focus] = useState(false)
  return (
    <Glass radius={28} style={[s.search, focused && s.focus, disabled && { opacity: 0.5 }]}>
      <View accessible={false} style={s.loupe}>
        <View style={s.handle} />
      </View>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityRole="search"
        returnKeyType="search"
        placeholder={placeholder}
        placeholderTextColor="#ffffffc0"
        autoCorrect={false}
        autoCapitalize="none"
        onFocus={() => focus(true)}
        onBlur={() => focus(false)}
        editable={!disabled}
        value={value}
        onChangeText={onChange}
        style={[s.text, { flex: 1, fontWeight: '400', padding: 0, minHeight: 44 }]}
      />
      {!!value && !disabled && (
        <IconButton
          variant="plain"
          accessibilityLabel={clearLabel}
          onPress={() => {
            onChange('')
            ref.current?.focus()
          }}
        >
          <Text style={s.close}>×</Text>
        </IconButton>
      )}
    </Glass>
  )
}
export function Stepper({
  label,
  value,
  onChange,
  disabled,
  ...options
}: Field<number> & RangeOptions) {
  const model = range(value, options)
  return (
    <Toolbar label={label}>
      <IconButton
        accessibilityLabel={'Decrease ' + label}
        disabled={disabled || model.current === model.previous}
        onPress={() => onChange(model.previous)}
      >
        <Text style={s.symbol}>−</Text>
      </IconButton>
      <View style={s.divider} />
      <IconButton
        accessibilityLabel={'Increase ' + label}
        disabled={disabled || model.current === model.next}
        onPress={() => onChange(model.next)}
      >
        <Text style={s.symbol}>+</Text>
      </IconButton>
    </Toolbar>
  )
}
export function NavigationBar({
  title,
  leading,
  trailing,
  style,
}: {
  title: string
  leading?: ReactNode
  trailing?: ReactNode
  style?: ViewProps['style']
}) {
  return (
    <View style={[s.navigation, style]}>
      <View style={s.side}>{leading}</View>
      <Text accessibilityRole="header" numberOfLines={1} style={s.title}>
        {title}
      </Text>
      <View style={[s.side, { alignItems: 'flex-end' }]}>{trailing}</View>
    </View>
  )
}
export function Toolbar({
  label,
  children,
  style,
  expanded,
}: {
  label: string
  children: ReactNode
  style?: ViewProps['style']
  /** Keep the last action visible when the toolbar folds. */
  expanded?: boolean
}) {
  const actions = Children.toArray(children)
  const [rect, select] = useState<LayoutRectangle>()
  const [held, hold] = useState(false)
  const [width, resize] = useState(0)
  const center = rect ? rect.x + rect.width / 2 : 0
  const motion = useLiquid(center, rect?.width ?? 1, rect?.height ?? 1, !!rect)
  const scale = useSpring(held ? 1.055 : 1, false, 1)
  const shift = useSpring(held && width ? (center / width - 0.5) * 12 : 0, false, 0)
  const opacity = useSpring(held ? 1 : 0)
  return (
    <Animated.View style={{ alignSelf: 'center', transform: [{ translateX: shift }, { scale }] }}>
      <Glass accessibilityLabel={label} radius={32} style={[s.toolbar, style]}>
        <View style={s.row} onLayout={(e) => resize(e.nativeEvent.layout.width)}>
          {rect && (
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }]}>
              <Highlight shape={motion.shape} top={rect.y} height={rect.height} />
            </Animated.View>
          )}
          <ToolPress.Provider
            value={(next) => {
              if (next) select(next)
              hold(!!next)
            }}
          >
            {expanded === undefined ? (
              children
            ) : (
              <>
                <Fold expanded={expanded}>{actions.slice(0, -1)}</Fold>
                {actions.at(-1)}
              </>
            )}
          </ToolPress.Provider>
        </View>
      </Glass>
    </Animated.View>
  )
}
export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
  disabled,
}: {
  title: string
  subtitle?: string
  leading?: ReactNode
  trailing?: ReactNode
  onPress?: () => void
  disabled?: boolean
}) {
  const content = (
    <>
      {leading}
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={[s.text, { fontWeight: '500' }]}>{title}</Text>
        {subtitle && <Text style={[s.small, { opacity: 0.78 }]}>{subtitle}</Text>}
      </View>
      {trailing ?? (onPress && <Text style={s.symbol}>{I18nManager.isRTL ? '‹' : '›'}</Text>)}
    </>
  )
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, subtitle].filter(Boolean).join(', ')}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.list,
        pressed && { backgroundColor: '#ffffff21' },
        disabled && { opacity: 0.5 },
      ]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={s.list}>{content}</View>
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
  const [{ width, height }, resize] = useState({ width: 0, height: 0 })
  const dock = kind === 'dock'
  const inset = kind === 'segment' ? 3 : 5
  const cell = Math.max(0, width - inset * 2) / Math.max(1, items.length)
  const index = items.findIndex((i) => i.value === value)
  const visual = (n: number) => (I18nManager.isRTL ? items.length - 1 - n : n)
  const center = (i: number) => inset + cell * (visual(i) + 0.5)
  const h = dock ? 5 : Math.max(1, height - inset * 2)
  const motion = useLiquid(center(index), dock ? h : Math.max(1, cell), h, cell > 0 && index >= 0)
  const handlers = useScrub(
    width,
    height,
    (x) => {
      const edge = inset + cell / 2
      const target = x == null ? center(index) : Math.max(edge, Math.min(width - edge, x))
      motion.follow(target, x != null)
    },
    (x) => {
      const i = visual(Math.floor((x - inset) / cell))
      return !disabled && items[i] && !items[i].disabled ? i : -1
    },
    (i) => onChange(items[i]!.value),
  )
  const inside = useContext(InsideSurface)
  const content = (
    <View
      {...handlers}
      style={[s.row, { padding: inset }]}
      onLayout={({ nativeEvent: { layout } }) => resize(layout)}
    >
      {index >= 0 && cell > 0 && (
        <Highlight shape={motion.shape} top={dock ? height - 8 : inset} height={h} dot={dock} />
      )}
      {items.map((item, i) => (
        <FluidItem key={item.value} center={center(i)} width={cell} motion={motion} dock={dock}>
          <Button
            variant="plain"
            disabled={disabled || item.disabled}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: item.value === value }}
            style={[
              s.item,
              kind === 'tab' && { minHeight: 54 },
              kind === 'segment' && { flexDirection: 'row' },
            ]}
            onPress={() => onChange(item.value)}
          >
            {item.icon}
            {kind === 'dock' && item.icon ? null : (
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  s.small,
                  {
                    fontSize: kind === 'tab' ? 11 : 14,
                    fontWeight: '600',
                  },
                ]}
              >
                {item.label}
              </Text>
            )}
          </Button>
        </FluidItem>
      ))}
    </View>
  )
  return kind === 'segment' || inside ? (
    <View accessibilityLabel={label} style={[s.tray, style]}>
      {content}
    </View>
  ) : (
    <Glass accessibilityLabel={label} radius={36} style={[s.floating, style]}>
      {content}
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
  const [width, resize] = useState(0)
  const amount = useSpring(clamp(value))
  const translateX = amount.interpolate({
    inputRange: [0, 1],
    outputRange: [I18nManager.isRTL ? width : -width, 0],
  })
  return (
    <View
      onLayout={(e) => resize(e.nativeEvent.layout.width)}
      accessibilityLabel={label}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamp(value) * 100) }}
      style={s.rail}
    >
      <Animated.View
        style={{
          height: 6,
          opacity: width ? 1 : 0,
          backgroundColor: 'white',
          borderRadius: 4,
          transform: [{ translateX }],
        }}
      />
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
  const dismiss = useRef(onDismiss)
  dismiss.current = onDismiss
  const autoDismiss = !!onDismiss
  useEffect(() => {
    if (duration && autoDismiss) {
      const id = setTimeout(() => dismiss.current?.(), duration)
      return () => clearTimeout(id)
    }
  }, [autoDismiss, duration])
  const [visible, show] = useState(false)
  const opacity = useSpring(visible ? 1 : 0, false, 1)
  useEffect(() => show(true), [])
  return (
    <Glass
      accessible
      accessibilityLiveRegion="polite"
      radius={28}
      style={[{ paddingHorizontal: 22, paddingVertical: 14 }, style]}
      {...rest}
    >
      <Animated.View
        style={{
          opacity,
          transform: [{ translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [5, 0] }) }],
        }}
      >
        {typeof children === 'string' ? <Text style={s.text}>{children}</Text> : children}
      </Animated.View>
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
        <InsideSurface.Provider value={false}>
          <Glass
            mode={Platform.OS === 'ios' ? 'system' : 'liquid'}
            accessibilityViewIsModal
            accessibilityLabel={label}
            tintColor="#181a35a8"
            radius={sheet ? 34 : 28}
            onAccessibilityEscape={onClose}
            style={[s.panel, !sheet && { maxWidth: 360 }]}
          >
            {sheet && <View style={s.grabber} />}
            <View style={s.heading}>
              <Text style={[s.text, { fontSize: 19, flex: 1 }]}>{label}</Text>
              <IconButton accessibilityLabel="Close" onPress={onClose}>
                ×
              </IconButton>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              {children}
            </ScrollView>
          </Glass>
        </InsideSurface.Provider>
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
export function ActionSheet({
  label,
  open,
  onClose,
  actions,
  cancelLabel = 'Cancel',
}: Omit<OverlayProps, 'children'> & { actions: readonly Action[]; cancelLabel?: string }) {
  return (
    <Sheet label={label} open={open} onClose={onClose}>
      {actions.map((action) => (
        <Button
          key={action.label}
          variant={action.destructive ? 'destructive' : 'glass'}
          disabled={action.disabled}
          onPress={() => {
            onClose()
            action.onPress()
          }}
        >
          {action.label}
        </Button>
      ))}
      <Button variant="plain" onPress={onClose}>
        {cancelLabel}
      </Button>
    </Sheet>
  )
}
const s = StyleSheet.create({
  plain: { backgroundColor: 'transparent', borderWidth: 0 },
  prominent: { backgroundColor: '#007aff', borderColor: '#ffffff57' },
  destructive: { backgroundColor: '#db302a', borderColor: '#ffffff57' },
  search: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    paddingStart: 17,
    paddingEnd: 5,
    borderWidth: 1,
    borderColor: 'transparent',
    minHeight: 50,
  },
  focus: { borderColor: '#9dd4ff' },
  loupe: {
    width: 15,
    height: 15,
    borderRadius: 8,
    borderColor: '#ffffffd9',
    borderWidth: 2,
    marginBottom: 3,
    marginEnd: 3,
  },
  handle: {
    position: 'absolute',
    backgroundColor: '#ffffffd9',
    width: 8,
    height: 2,
    borderRadius: 2,
    top: 12,
    left: 9,
    transform: [{ rotate: '45deg' }],
  },
  close: {
    fontSize: 18,
    lineHeight: 20,
    textAlign: 'center',
    width: 20,
    height: 20,
    color: '#283240',
    backgroundColor: '#ffffffc9',
    borderRadius: 10,
    overflow: 'hidden',
  },
  navigation: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    gap: 8,
  },
  side: { flex: 1, alignItems: 'flex-start' },
  title: {
    color: 'white',
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.35,
    maxWidth: '50%',
    textShadowColor: '#0006',
    textShadowRadius: 6,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    padding: 3,
    boxShadow: '0 4px 14px #00000020',
  },
  symbol: { fontSize: 24, color: 'white' },
  divider: { backgroundColor: '#ffffff50', height: 20, width: StyleSheet.hairlineWidth },
  list: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 17,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#ffffff30',
  },
  grabber: {
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#ffffff66',
    alignSelf: 'center',
    marginTop: -10,
  },

  text: { color: 'white', fontSize: 16, fontWeight: '600' },
  small: { color: 'white', fontSize: 13, fontWeight: '500' },
  button: {
    backgroundColor: '#ffffff25',
    borderWidth: 1,
    borderColor: '#ffffff45',
    borderRadius: 32,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  field: {
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: '#11172755',
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 46,
    fontWeight: '400',
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  tray: { backgroundColor: '#0b172b3d', borderRadius: 32, alignSelf: 'stretch' },
  floating: { alignSelf: 'stretch', boxShadow: '0 6px 16px -3px #01081745' },
  item: { gap: 3, paddingHorizontal: 2, paddingVertical: 4 },
  rail: { height: 6, backgroundColor: '#ffffff40', borderRadius: 4, overflow: 'hidden' },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#ffffff33',
    borderRadius: 16,
    overflow: 'hidden',
    alignSelf: 'flex-start',
  },
  scrim: { flex: 1, paddingHorizontal: 16, paddingVertical: 40, backgroundColor: '#0f112c66' },
  panel: { width: '100%', maxWidth: 550, alignSelf: 'center', padding: 22, gap: 16, maxHeight: '100%' },
  heading: { alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row' },
})
