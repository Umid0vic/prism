import { useEffect } from 'react'
import { Animated, Pressable, useAnimatedValue, type PressableProps } from 'react-native'
import { useReducedMotion } from './motion.js'

// Animate the visual feedback only when someone presses a row.
export function PressRow(props: PressableProps) {
  const scale = useAnimatedValue(1)
  const reduced = useReducedMotion()
  useEffect(() => {
    if (reduced || props.disabled) scale.setValue(1)
    return () => scale.stopAnimation()
  }, [scale, reduced, props.disabled])
  const aim = (held: boolean) => {
    if (reduced) return
    Animated.spring(scale, {
      toValue: held ? 0.975 : 1,
      stiffness: held ? 720 : 460,
      damping: held ? 38 : 29,
      mass: 1,
      useNativeDriver: true,
    }).start()
  }
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        {...props}
        onPressIn={(e) => {
          aim(true)
          props.onPressIn?.(e)
        }}
        onPressOut={(e) => {
          aim(false)
          props.onPressOut?.(e)
        }}
      />
    </Animated.View>
  )
}
