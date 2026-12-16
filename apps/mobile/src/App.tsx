import { useEffect, useState } from 'react'
import {
  StatusBar,
  ScrollView,
  Text,
  View,
  Image,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import {
  Layers,
  Columns2,
  Timer,
  TextCursorInput,
  SlidersHorizontal,
  RotateCcw,
  Check,
  X,
  PanelsTopLeft,
  Aperture,
  House,
  Star,
} from 'lucide-react-native'
import {
  GlassScene,
  Card,
  IconButton,
  Button,
  Slider,
  Switch,
  Progress,
  Sheet,
  Dialog,
  TextField,
  Toast,
  SegmentedControl,
  TabBar,
  Dock,
  Badge,
  defaults,
  useInvalidateGlass,
  type Optics,
} from '@prism-glass/native'

const scenes = [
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
const demos = [
  { value: 'Lens', label: 'Lens study', icon: <Aperture color="white" /> },
  { value: 'Timer', label: 'Timer', icon: <Timer color="white" /> },
  { value: 'Controls', label: 'Controls', icon: <TextCursorInput color="white" /> },
  { value: 'Navigation', label: 'Navigation', icon: <PanelsTopLeft color="white" /> },
] as const
type Demo = (typeof demos)[number]['value']
function Countdown() {
  const [active, start] = useState(false),
    [left, set] = useState(60)
  useEffect(() => {
    if (!active) return
    const until = Date.now() + left * 1000
    const timer = setInterval(() => set(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 250)
    return () => clearInterval(timer)
  }, [active])
  useEffect(() => {
    if (left === 0) start(false)
  }, [left])
  return (
    <Card radius={32} style={s.card}>
      <View style={s.row}>
        <Text style={s.heading}>Focus</Text>
        <Badge>{active ? 'Running' : left ? 'Ready' : 'Complete'}</Badge>
      </View>
      <Text style={s.time}>
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
      </Text>
      <Progress value={1 - left / 60} label="Elapsed time" />
      <View style={s.row}>
        <Button
          onPress={() => {
            start(false)
            set(60)
          }}
        >
          Reset
        </Button>
        <Button
          onPress={() => {
            if (!left) set(60)
            start(!active)
          }}
        >
          {active ? 'Pause' : 'Start'}
        </Button>
      </View>
    </Card>
  )
}
function Study() {
  const [offset, setOffset] = useState(0)
  const [mode, select] = useState('Glass')
  return (
    <View style={s.example}>
      <GlassScene source={scenes[4]!} style={s.study}>
        <Card
          accessibilityLabel="Horizon lens"
          radius={240}
          mode={mode === 'Blur' ? 'blur' : 'liquid'}
          optics={{
            refraction: 0.92,
            magnification: 0,
            depth: 0.88,
            blur: mode === 'Blur' ? 20 : 0,
            adaptive: false,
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
function Examples({ demo, show }: { demo: Demo; show: (v: string) => void }) {
  const [name, set] = useState(''),
    [page, go] = useState('Home'),
    [choice, choose] = useState('Day')
  if (demo === 'Lens') return <Study />
  if (demo === 'Timer') return <Countdown />
  if (demo === 'Navigation')
    return (
      <View style={s.example}>
        <TabBar
          label="Pages"
          items={[
            { value: 'Home', label: 'Home', icon: <House color="white" /> },
            { value: 'Saved', label: 'Saved', icon: <Star color="white" /> },
          ]}
          value={page}
          onChange={go}
        />
        <Card style={s.card}>
          <Text style={s.heading}>{page}</Text>
          <View style={s.row}>
            <Button onPress={() => show('Dialog')}>Dialog</Button>
            <Button onPress={() => show('Sheet')}>Sheet</Button>
          </View>
        </Card>
      </View>
    )
  return (
    <Card radius={30} style={s.card}>
      <Text style={s.heading}>New reminder</Text>
      <TextField
        accessibilityLabel="Title"
        value={name}
        onChangeText={set}
        placeholder="Reminder title"
      />
      <SegmentedControl
        label="Repeat"
        value={choice}
        onChange={choose}
        items={['Day', 'Week', 'Month'].map((value) => ({ value, label: value }))}
      />
      <Button disabled={!name.trim()} onPress={() => show(name + ' · Every ' + choice.toLowerCase())}>
        Preview
      </Button>
    </Card>
  )
}
function Compare() {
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
function Playground({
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
  const [demo, select] = useState<Demo>('Timer'),
    [compare, toggle] = useState(false),
    [overlay, show] = useState('')
  const invalidate = useInvalidateGlass()
  const close = () => show('')
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={[s.row, s.top]}>
        <Layers color="white" size={28} />
        <Text style={[s.heading, { flex: 1 }]}>Liquid Glass</Text>
        <IconButton
          accessibilityLabel={compare ? 'Exit comparison' : 'Compare'}
          onPress={() => toggle(!compare)}
        >
          {compare ? <X color="white" /> : <Columns2 color="white" size={20} />}
        </IconButton>
      </View>
      <ScrollView
        onScroll={invalidate}
        scrollEventThrottle={16}
        onContentSizeChange={invalidate}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.content}
      >
        <View style={s.column}>
          {compare ? <Compare /> : <Examples demo={demo} show={show} />}
          <Card style={s.panel} tintColor="#0d143363">
            <View style={s.row}>
              <SlidersHorizontal color="white" size={19} />
              <Text style={[s.heading, { flex: 1 }]}>
                {demo === 'Lens' && !compare ? 'Outer scene' : 'Optics'}
              </Text>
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
                  <Image source={src} style={StyleSheet.absoluteFill} />
                  {background === i && <Check color="white" size={18} />}
                </Pressable>
              ))}
            </View>
          </Card>
        </View>
      </ScrollView>
      <Dock
        style={{ marginVertical: 6 }}
        label="Demos"
        items={demos}
        value={demo}
        onChange={(v) => {
          select(v)
          toggle(false)
        }}
      />
      <Dialog label="Dialog" open={overlay === 'Dialog'} onClose={close}>
        <Text style={s.label}>A modal glass surface.</Text>
        <Button onPress={close}>Done</Button>
      </Dialog>
      <Sheet label="Sheet" open={overlay === 'Sheet'} onClose={close}>
        <Button onPress={() => show('Action complete')}>Show toast</Button>
      </Sheet>
      {overlay && !['Dialog', 'Sheet'].includes(overlay) && (
        <Toast style={s.toast} onDismiss={close}>
          {overlay}
        </Toast>
      )}
    </SafeAreaView>
  )
}
export default function App() {
  const [settings, set] = useState<Optics>(defaults),
    [background, choose] = useState(0)
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <GlassScene source={scenes[background]!} optics={settings}>
        <Playground {...{ settings, set, background, choose }} />
      </GlassScene>
    </SafeAreaProvider>
  )
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  top: { paddingHorizontal: 20, paddingVertical: 8 },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingVertical: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  column: { maxWidth: 440, width: '100%', gap: 18 },
  card: { padding: 22, gap: 14 },
  panel: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 20, gap: 10 },
  heading: { fontSize: 21, fontWeight: '700', letterSpacing: -0.6, color: 'white' },
  label: { color: 'white', fontSize: 15, fontWeight: '500' },
  time: { color: 'white', fontSize: 50, fontWeight: '400', fontVariant: ['tabular-nums'] },
  example: { alignItems: 'center', gap: 14 },
  study: {
    width: '100%',
    height: 266,
    flex: 0,
    borderRadius: 26,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: {
    height: 46,
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toast: { position: 'absolute', top: '20%', alignSelf: 'center', maxWidth: '90%' },
})
