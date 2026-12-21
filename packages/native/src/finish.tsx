import { Animated, StyleSheet, View } from 'react-native'

type Scheme = 'light' | 'dark'
type Radius = number | Animated.AnimatedInterpolation<number> | Animated.Value

// Offset highlights follow the live corner radius. The shaded inner edge
// separates a pale rim from white paper without another blur layer.
const rims = {
  light:
    'inset 1px 1px 0 rgba(255,255,255,0.96), inset -1px -1px 0 rgba(255,255,255,0.73), ' +
    'inset 0 -3px 4px -1px rgba(34,58,76,0.18), inset 2px 6px 9px -5px rgba(255,255,255,0.88)',
  dark:
    'inset 1px 1px 0 rgba(255,255,255,0.56), inset -1px -1px 0 rgba(255,255,255,0.22), ' +
    'inset 0 -3px 4px -1px rgba(0,0,0,0.34), inset 2px 6px 9px -5px rgba(222,239,255,0.25)',
}
const shadows = {
  light:
    '0 0 0 0.5px rgba(16,24,40,0.10), 0 7px 19px rgba(16,24,40,0.13), 0 2px 3px rgba(16,24,40,0.08)',
  dark: '0 0 0 0.5px rgba(0,0,0,0.34), 0 9px 24px rgba(0,0,0,0.40), 0 2px 4px rgba(0,0,0,0.28)',
}

/** The soft outer shadow. Apply it to a view without `overflow: 'hidden'`. */
export const finishShadow = (scheme: Scheme) => shadows[scheme]
/** The outer shadow as its own layer, for a glass body that clips its children. */
export function FinishShadow({ scheme, radius }: { scheme: Scheme; radius: number }) {
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, boxShadow: shadows[scheme] }]}
    />
  )
}
/** The specular rim and inner top sheen. Render it above the tint and below the content. */
export function FinishRim({ scheme, radius }: { scheme: Scheme; radius: Radius }) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, boxShadow: rims[scheme] }]}
    />
  )
}
