import { useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { Check, RotateCcw, SlidersHorizontal } from 'lucide-react-native'
import {
  Card,
  GlassScene,
  IconButton,
  SegmentedControl,
  Slider,
  Switch,
  defaults,
  type Optics,
} from '@prism-glass/native'
import { s } from './styles'
export const scenes = [
  require('../../../assets/dusk.png'),
  require('../../../assets/wave.png'),
  require('../../../assets/bloom.png'),
  require('../../../assets/grid.png'),
  require('../../../assets/horizon.png'),
] as number[]
const names = ['Alpine dusk', 'Tidal', 'Silk', 'Grid', 'Horizon']
const controls = [
  ['refraction', 'Refraction'],
  ['dispersion', 'Dispersion'],
  ['blur', 'Blur'],
  ['specular', 'Specular'],
  ['depth', 'Depth'],
  ['magnification', 'Magnification'],
] as const
export function Study() {
  const [offset, setOffset] = useState(0)
  const [mode, select] = useState('Glass')
  return (
    <View style={s.example}>
      <GlassScene source={scenes[4]!} style={s.study}>
        <Card
          accessibilityLabel="Horizon lens"
          radius={240}
          material="clear"
          mode={mode === 'Blur' ? 'blur' : 'liquid'}
          optics={{
            refraction: 0.92,
            magnification: 0,
            depth: 0.88,
            blur: mode === 'Blur' ? 20 : 0,

            specular: mode === 'Refraction' ? 0 : 1,
            dispersion: mode === 'Refraction' ? 0 : 0.08,
          }}
          style={{ width: '77%', maxWidth: 294, aspectRatio: 1.72, top: offset - 5 }}
        />
      </GlassScene>
      <SegmentedControl
        items={['Blur', 'Refraction', 'Glass'].map((value) => ({ value, label: value }))}
        label="Optical layers"
        value={mode}
        onChange={select}
      />
      <Text style={s.label}>Move across the horizon</Text>
      <Slider label="Lens position" min={-38} max={38} step={1} value={offset} onChange={setOffset} />
    </View>
  )
}
export function Compare() {
  const { width, height } = useWindowDimensions()
  const side = Math.min(190, (width - 52) / 2)
  const sample = [width * 0.52 - side / 2, height * 0.52 - side / 2] as const
  return (
    <View style={s.row}>
      {(['blur', 'liquid'] as const).map((mode) => (
        <View key={mode} style={s.example}>
          <Card
            radius={40}
            mode={mode}
            sampleAt={sample}
            style={{ width: side, height: side }}
            tintColor={mode === 'blur' ? '#ebedff26' : 'transparent'}
          />
          <Text style={s.label}>{mode === 'blur' ? 'Standard blur' : 'Liquid Glass'}</Text>
        </View>
      ))}
    </View>
  )
}
export function OpticsPanel({
  settings,
  set,
  background,
  choose,
}: {
  settings: Optics
  set: (o: Optics) => void
  background: number
  choose: (i: number) => void
}) {
  return (
    <Card style={s.panel} tintColor="#0d143363">
      <View style={s.row}>
        <SlidersHorizontal color="white" size={19} />
        <Text style={[s.heading, { flex: 1 }]}>Material</Text>
        <IconButton accessibilityLabel="Reset optics" onPress={() => set(defaults)}>
          <RotateCcw size={18} color="white" />
        </IconButton>
      </View>
      {controls.map(([key, label]) => {
        const blur = key === 'blur',
          n = Math.round((settings[key] ?? defaults[key]) * (blur ? 1 : 100))
        return (
          <View key={key}>
            <View style={s.row}>
              <Text style={s.label}>{label}</Text>
              <Text style={s.label}>
                {n}
                {blur ? ' px' : '%'}
              </Text>
            </View>
            <Slider
              label={label}
              max={blur ? 32 : 100}
              value={n}
              onChange={(v) => set({ ...settings, [key]: blur ? v : v / 100 })}
            />
          </View>
        )
      })}
      <View style={s.row}>
        <Text style={s.label}>Adaptive contrast</Text>
        <Switch
          label="Adaptive contrast"
          value={settings.adaptive}
          onChange={(adaptive) => set({ ...settings, adaptive })}
        />
      </View>
      <View style={s.row}>
        {scenes.map((src, i) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={names[i]}
            accessibilityState={{ selected: background === i }}
            onPress={() => choose(i)}
            key={names[i]}
            style={[s.thumb, background === i && { borderColor: 'white' }]}
          >
            <Image source={src} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} />
            {background === i && <Check color="white" size={18} />}
          </Pressable>
        ))}
      </View>
    </Card>
  )
}
