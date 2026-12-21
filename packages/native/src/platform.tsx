import type { RefObject } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import { Refraction } from './refraction'
import { BlurView } from 'expo-blur'
import { GlassView, isLiquidGlassAvailable, isGlassEffectAPIAvailable } from 'expo-glass-effect'
import type { Material } from '@prism-glass/core'

export function hasSystemGlass() {
  return Platform.OS === 'ios' && isGlassEffectAPIAvailable() && isLiquidGlassAvailable()
}
export function glassMode(
  solid: boolean,
  system: boolean,
  androidVersion: number | null,
  target: boolean,
) {
  if (solid) return 'solid'
  if (system) return 'system'
  if (androidVersion !== null && (!target || androidVersion < 31)) return 'tint'
  return 'blur'
}
export function PlatformGlass({
  mode,
  scheme,
  material,
  radius,
  reduced,
  target,
  blur,
  refract = true,
}: {
  mode: ReturnType<typeof glassMode>
  scheme: 'light' | 'dark'
  material: Material
  radius: number
  reduced: boolean
  target?: RefObject<View | null>
  blur: number
  refract?: boolean
}) {
  if (mode === 'system')
    return (
      <GlassView
        isInteractive={!reduced}
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
        glassEffectStyle={material}
        colorScheme={scheme}
      />
    )
  if (mode !== 'blur') return null
  if (Platform.OS === 'android' && (!target || Number(Platform.Version) < 31))
    return <View style={[StyleSheet.absoluteFill, { backgroundColor: '#22263bdf' }]} />
  const background = (
    <BlurView
      tint={scheme}
      blurTarget={target}
      blurMethod="dimezisBlurViewSdk31Plus"
      intensity={Math.min(100, blur * 4)}
      style={StyleSheet.absoluteFill}
    />
  )
  return refract && Platform.OS === 'android' ? (
    <Refraction radius={radius}>{background}</Refraction>
  ) : (
    background
  )
}
