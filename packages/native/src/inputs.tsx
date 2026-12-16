import { useRef, useState } from 'react'
import {
  Animated,
  I18nManager,
  Platform,
  Pressable,
  StyleSheet,
  Switch as Toggle,
  View,
  type GestureResponderEvent,
} from 'react-native'
import NativeSlider from '@react-native-community/slider'
import { range, type RangeOptions } from '@prism-glass/core'
import { useSpring } from './motion.js'

export interface Field<T> {
  label: string
  value: T
  onChange: (value: T) => void
  disabled?: boolean
}

type SliderProps = Field<number> & RangeOptions & { accentColor?: string }
type SwitchProps = Field<boolean> & { accentColor?: string }

export function Switch({ accentColor = '#34c759', ...props }: SwitchProps) {
  if (Platform.OS === 'ios')
    return (
      <Toggle
        accessibilityLabel={props.label}
        value={props.value}
        onValueChange={props.onChange}
        disabled={props.disabled}
        trackColor={{ true: accentColor, false: '#ffffff55' }}
      />
    )
  return <GlassSwitch {...props} accentColor={accentColor} />
}

function GlassSwitch({ label, value, onChange, disabled, accentColor }: SwitchProps) {
  const [pressed, press] = useState(false)
  const start = useRef(0)
  const lastDrag = useRef<number | undefined>(undefined)
  const shift = useSpring(Number(value), pressed)
  const scale = useSpring(pressed ? 1.22 : 1, false, 1)
  const reset = () => {
    press(false)
  }
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      style={[styles.switchTarget, disabled && styles.dim]}
      onPressIn={(e) => {
        lastDrag.current = undefined
        start.current = e.nativeEvent.pageX
        press(true)
      }}
      onTouchMove={(e) => {
        if (!pressed || disabled) return
        const dx = (e.nativeEvent.pageX - start.current) * (I18nManager.isRTL ? -1 : 1)
        if (lastDrag.current != null || Math.abs(dx) > 4) {
          lastDrag.current = Math.max(0, Math.min(1, Number(value) + dx / 22))
          shift.setValue(lastDrag.current)
        }
      }}
      onPressOut={reset}
      onPress={() => {
        const next = lastDrag.current == null ? !value : lastDrag.current >= 0.5
        if (next !== value) onChange(next)
        lastDrag.current = undefined
      }}
    >
      <View style={styles.switch}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: accentColor, borderRadius: 18, opacity: shift },
          ]}
        />
        <Animated.View
          style={[
            styles.thumb,
            styles.cap,
            pressed && styles.clear,
            {
              transform: [
                { translateX: Animated.multiply(shift, I18nManager.isRTL ? -22 : 22) },
                { scaleX: scale },
                { scaleY: scale },
              ],
            },
          ]}
        />
      </View>
    </Pressable>
  )
}

export function Slider({ accentColor = 'white', ...props }: SliderProps) {
  if (Platform.OS === 'ios')
    return (
      <NativeSlider
        accessibilityLabel={props.label}
        value={props.value}
        accessibilityState={{ disabled: props.disabled }}
        disabled={props.disabled}
        minimumValue={props.min ?? 0}
        maximumValue={props.max ?? 100}
        step={props.step ?? 1}
        onValueChange={props.onChange}
        minimumTrackTintColor={accentColor}
        maximumTrackTintColor="#ffffff55"
        style={{ width: '100%', height: 44 }}
      />
    )
  return <GlassSlider {...props} accentColor={accentColor} />
}

const knob = 36
function GlassSlider({ label, value, onChange, disabled, accentColor, ...options }: SliderProps) {
  const [width, resize] = useState(0)
  const [held, hold] = useState(false)
  const start = useRef<{ x: number; y: number } | null>(null)
  const horizontal = useRef(false)
  const scale = useSpring(held ? 1.24 : 1, false, 1)
  const model = range(value, options)
  const travel = Math.max(0, width - knob)
  const offset = model.fraction * travel
  const change = (next: number) => {
    if (!disabled && next !== model.current) onChange(next)
  }
  function move(event: GestureResponderEvent) {
    if (!travel) return
    const x = event.nativeEvent.locationX
    change(model.fromFraction(((I18nManager.isRTL ? width - x : x) - knob / 2) / travel))
  }
  return (
    <View
      accessible
      accessibilityLabel={label}
      accessibilityRole="adjustable"
      accessibilityState={{ disabled }}
      accessibilityValue={{ min: model.min, max: model.max, now: model.current }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'increment') change(model.next)
        if (nativeEvent.actionName === 'decrement') change(model.previous)
      }}
      onLayout={(e) => resize(e.nativeEvent.layout.width)}
      style={[styles.slider, disabled && styles.dim]}
      onStartShouldSetResponder={() => !disabled}
      onResponderGrant={(e) => {
        start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }
        horizontal.current = false
        hold(true)
      }}
      onResponderMove={(e) => {
        if (!start.current) return
        const dx = Math.abs(e.nativeEvent.pageX - start.current.x)
        const dy = Math.abs(e.nativeEvent.pageY - start.current.y)
        if (!horizontal.current && dy > 4 && dy > dx) {
          start.current = null
          hold(false)
          return
        }
        if (dx > 4) horizontal.current = true
        if (horizontal.current) move(e)
      }}
      onResponderTerminationRequest={() => !horizontal.current}
      onResponderRelease={(e) => {
        if (start.current) move(e)
        hold(false)
      }}
      onResponderTerminate={() => hold(false)}
    >
      <View pointerEvents="none" style={styles.track}>
        <View style={{ width: offset + knob / 2, height: '100%', backgroundColor: accentColor }} />
      </View>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.thumb,
          styles.knob,
          held && styles.clear,
          {
            start: offset,
            transform: [
              { scaleX: scale },
              { scaleY: scale.interpolate({ inputRange: [1, 1.24], outputRange: [1, 1.14] }) },
            ],
          },
        ]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  dim: { opacity: 0.45 },
  switchTarget: { minHeight: 44, justifyContent: 'center', alignSelf: 'center' },
  switch: {
    width: 63,
    height: 28,
    borderRadius: 18,
    backgroundColor: '#ffffff45',
    justifyContent: 'center',
  },
  cap: { width: 37, height: 24, marginStart: 2 },
  thumb: {
    backgroundColor: '#fff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ffffffee',
    boxShadow: '0 2px 6px rgba(0,0,0,0.24), inset 0 -1px 2px rgba(10,24,44,0.08)',
  },
  clear: {
    backgroundColor: '#ffffff66',
    boxShadow: '0 3px 9px rgba(0,0,0,0.28), inset 0 2px 5px white',
  },
  slider: { width: '100%', height: 44, justifyContent: 'center' },
  knob: { width: knob, height: 24, position: 'absolute' },
  track: { height: 6, borderRadius: 4, overflow: 'hidden', backgroundColor: '#ffffff47' },
})
