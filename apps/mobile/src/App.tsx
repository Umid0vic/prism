import { useEffect, useState } from 'react'
import {
  Animated,
  useAnimatedValue,
  Linking,
  StatusBar,
  ScrollView,
  View,
  StyleSheet,
} from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import {
  Aperture,
  Layers,
  Columns2,
  SlidersHorizontal,
  Timer as Clock,
  X,
  LayoutGrid,
  ListChecks,
} from 'lucide-react-native'
import {
  useReducedMotion,
  GlassScene,
  IconButton,
  NavigationBar,
  TabBar,
  Toast,
  defaults,
  useInvalidateGlass,
  type Optics,
} from '@prism-glass/native'
import { Panels } from './Panels'
import { Timer, useTimer } from './Timer'
import { Actions, Controls } from './Examples'
import { Compare, OpticsPanel, scenes, Study } from './OpticsPanel'
import { s } from './styles'

const tabs = [
  { value: 'Timer', label: 'Timer', icon: <Clock color="white" /> },
  { value: 'Controls', label: 'Controls', icon: <ListChecks color="white" /> },
  { value: 'Actions', label: 'Actions', icon: <LayoutGrid color="white" /> },
  { value: 'Panels', label: 'Panels', icon: <Layers color="white" /> },
  { value: 'Lens', label: 'Lens study', icon: <Aperture color="white" /> },
] as const
type Tab = (typeof tabs)[number]['value']
type Tool = 'Compare' | 'Optics'

function Screen({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion()
  const opacity = useAnimatedValue(reduced ? 1 : 0)
  useEffect(() => {
    if (reduced) {
      opacity.setValue(1)
      return
    }
    const fade = Animated.timing(opacity, { toValue: 1, duration: 190, useNativeDriver: true })
    fade.start()
    return () => fade.stop()
  }, [opacity, reduced])
  return <Animated.View style={[s.column, { opacity }]}>{children}</Animated.View>
}
function Demo({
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
  const [tab, select] = useState<Tab>('Timer')
  const [tool, open] = useState<Tool | null>(null)
  const [message, notify] = useState('')
  useEffect(() => {
    let live = true
    const navigate = (url: string | null) => {
      const destination = url?.split(/[?#]/)[0]?.split('/').pop()?.toLowerCase()
      const item = tabs.find((t) => t.value.toLowerCase() === destination)
      if (live && item) {
        select(item.value)
        open(null)
        notify('')
      }
    }
    void Linking.getInitialURL().then(navigate)
    const subscription = Linking.addEventListener('url', (event) => navigate(event.url))
    return () => {
      live = false
      subscription.remove()
    }
  }, [])
  const timer = useTimer()
  const invalidate = useInvalidateGlass()
  const comparing = tool === 'Compare'
  const tuning = tool === 'Optics'
  return (
    <SafeAreaView style={{ flex: 1, paddingHorizontal: 18, paddingVertical: 6 }}>
      <NavigationBar
        title={tool ?? 'Prism'}
        leading={
          <IconButton
            accessibilityLabel={comparing ? 'Exit comparison' : 'Compare'}
            onPress={() => open(comparing ? null : 'Compare')}
          >
            {comparing ? <X color="white" /> : <Columns2 color="white" size={21} />}
          </IconButton>
        }
        trailing={
          <IconButton
            accessibilityLabel={tuning ? 'Close optics' : 'Optics'}
            onPress={() => open(tuning ? null : 'Optics')}
          >
            {tuning ? <X color="white" /> : <SlidersHorizontal color="white" size={21} />}
          </IconButton>
        }
      />
      <View style={{ flex: 1 }}>
        <ScrollView
          key={tool ?? tab}
          onScroll={invalidate}
          onContentSizeChange={invalidate}
          scrollEventThrottle={16}
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.content}
        >
          <Screen>
            {tool ? (
              <>
                {comparing && <Compare />}
                <OpticsPanel {...{ settings, set, background, choose }} />
              </>
            ) : tab === 'Timer' ? (
              <Timer timer={timer} />
            ) : tab === 'Controls' ? (
              <Controls notify={notify} />
            ) : tab === 'Actions' ? (
              <Actions notify={notify} />
            ) : tab === 'Panels' ? (
              <Panels />
            ) : (
              <Study />
            )}
          </Screen>
        </ScrollView>
        {!!message && (
          <Toast key={message} style={s.toast} onDismiss={() => notify('')}>
            {message}
          </Toast>
        )}
      </View>
      <TabBar
        label="Demos"
        items={tabs}
        value={tab}
        onChange={(value) => {
          select(value)
          open(null)
          notify('')
        }}
        style={{ maxWidth: 440, width: '100%', alignSelf: 'center' }}
      />
    </SafeAreaView>
  )
}

export default function App() {
  const [settings, set] = useState<Optics>(defaults)
  const [background, choose] = useState(0)
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <GlassScene source={scenes[background]!} optics={settings}>
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: '#09132638' }]}
        />
        <Demo {...{ settings, set, background, choose }} />
      </GlassScene>
    </SafeAreaProvider>
  )
}
