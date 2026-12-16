import { useRef, useEffect, useSyncExternalStore } from 'react'
import { AccessibilityInfo, Platform, Animated, useAnimatedValue } from 'react-native'

// Share each OS subscription across all surfaces and controls.
function preference(
  event: 'reduceMotionChanged' | 'reduceTransparencyChanged',
  read: () => Promise<boolean>,
) {
  let value = false
  let subscription: ReturnType<typeof AccessibilityInfo.addEventListener> | undefined
  const listeners = new Set<() => void>()
  const snapshot = () => value
  const update = (enabled: boolean) => {
    value = enabled
    listeners.forEach((listener) => listener())
  }
  const subscribe = (listener: () => void) => {
    if (event === 'reduceTransparencyChanged' && Platform.OS !== 'ios') return () => {}
    listeners.add(listener)
    if (!subscription) {
      let changed = false
      const current = (subscription = AccessibilityInfo.addEventListener(event, (enabled) => {
        changed = true
        update(enabled)
      }))
      void read().then((enabled) => {
        if (!changed && subscription === current) update(enabled)
      })
    }
    return () => {
      listeners.delete(listener)
      if (!listeners.size) {
        subscription?.remove()
        subscription = undefined
      }
    }
  }
  return function usePreference() {
    return useSyncExternalStore(subscribe, snapshot)
  }
}
export const useReducedMotion = preference('reduceMotionChanged', () =>
  AccessibilityInfo.isReduceMotionEnabled(),
)
export const useSolid = preference('reduceTransparencyChanged', () =>
  AccessibilityInfo.isReduceTransparencyEnabled(),
)

export function useSpring(target: number, snap = false, reducedValue = target) {
  const reduced = useReducedMotion()
  const position = useAnimatedValue(reduced ? reducedValue : target)
  const initial = useRef(true)
  useEffect(() => {
    if (initial.current) {
      initial.current = false
      return
    }
    if (snap || reduced) {
      position.setValue(reduced ? reducedValue : target)
      return
    }
    const animation = Animated.spring(position, {
      toValue: target,
      stiffness: 420,
      damping: 30,
      mass: 1,
      useNativeDriver: true,
    })
    animation.start()
    return () => animation.stop()
  }, [target, reduced, position, snap, reducedValue])
  return position
}
