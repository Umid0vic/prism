import { requireNativeView, requireOptionalNativeModule } from 'expo'
import { Platform, StyleSheet, type ViewProps } from 'react-native'
import type { RefractionProps } from './refraction.js'

const name = 'PrismRefraction'
// Expo Go and older development builds can use the same JavaScript bundle.
const Lens =
  Number(Platform.Version) >= 33 && requireOptionalNativeModule<object>(name)
    ? requireNativeView<ViewProps & { radius: number }>(name)
    : null

/** The parent clips the blur. Text and touch targets stay outside this effect. */
export function Refraction({ radius, children }: RefractionProps) {
  if (!Lens) return <>{children}</>
  return (
    <Lens style={StyleSheet.absoluteFill} pointerEvents="none" radius={radius}>
      {children}
    </Lens>
  )
}
