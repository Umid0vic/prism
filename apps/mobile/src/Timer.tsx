import { useEffect, useState } from 'react'
import { Text, View, StyleSheet, useWindowDimensions } from 'react-native'
import { Circle, Svg } from 'react-native-svg'
import { Pause, Play, RotateCcw, Timer as Clock } from 'lucide-react-native'
import { Button, Glass, IconButton, SegmentedControl } from '@prism-glass/native'

const presets = ['1', '5', '15', '25'].map((value) => ({ value, label: value + ' min' }))

// Store a deadline so late ticks and background time do not extend the session.
export function useTimer() {
  const [minutes, setMinutes] = useState('5')
  const duration = Number(minutes) * 60
  const [remaining, setRemaining] = useState(duration * 1000)
  const [deadline, setDeadline] = useState<number | null>(null)
  function reset(value = minutes) {
    setMinutes(value)
    setRemaining(Number(value) * 60000)
    setDeadline(null)
  }
  return {
    minutes,
    remaining,
    duration,
    deadline,
    select: reset,
    reset: () => reset(),
    toggle() {
      const now = Date.now()
      if (deadline !== null && deadline > now) {
        setRemaining(deadline - now)
        setDeadline(null)
      } else setDeadline(now + (deadline !== null || !remaining ? duration * 1000 : remaining))
    },
  }
}

// Only the visible timer needs a clock. Other tabs keep the deadline without a tick.
function useSeconds(deadline: number | null, remaining: number) {
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    if (deadline === null || deadline <= now) return
    const delay = (deadline - now) % 1000 || 1000
    const id = setTimeout(() => tick(Date.now()), delay)
    return () => clearTimeout(id)
  }, [deadline, now])
  useEffect(() => tick(Date.now()), [deadline])
  return Math.ceil((deadline === null ? remaining : Math.max(0, deadline - now)) / 1000)
}

export function Timer({ timer }: { timer: ReturnType<typeof useTimer> }) {
  const { width, height } = useWindowDimensions()
  const size = Math.min(316, width - 64, Math.max(230, height * 0.38))
  const { deadline, remaining, duration } = timer
  const seconds = Math.min(duration, useSeconds(deadline, remaining))
  const active = deadline !== null && seconds > 0
  const ready = remaining === duration * 1000 && deadline === null
  const action = active ? 'Pause' : ready ? 'Start' : seconds ? 'Resume' : 'Restart'
  const Icon = active ? Pause : Play
  const radius = size / 2 - 14
  const circumference = 2 * Math.PI * radius
  return (
    <View style={styles.stack}>
      <Glass
        radius={size / 2}
        style={[styles.dial, { width: size, height: size }]}
        tintColor="#06122a33"
      >
        <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#ffffff30"
            strokeWidth={4}
            fill="none"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#ffe0a6"
            strokeWidth={4}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={[circumference, circumference]}
            strokeDashoffset={circumference * (1 - seconds / duration)}
            rotation={-90}
            origin={size / 2 + ',' + size / 2}
          />
        </Svg>
        <View style={styles.caption}>
          <Clock size={17} color="#ffe0a6" />
          <Text style={styles.label}>Focus</Text>
        </View>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.time, { fontSize: size * 0.247 }]}>
          {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
        </Text>
        <Text style={styles.status}>
          {active ? 'Running' : ready ? 'Ready' : seconds ? 'Paused' : 'Complete'}
        </Text>
      </Glass>
      <SegmentedControl
        label="Duration"
        items={presets}
        value={timer.minutes}
        onChange={timer.select}
        disabled={active}
      />
      <View style={styles.actions}>
        <IconButton accessibilityLabel="Reset timer" style={styles.reset} onPress={timer.reset}>
          <RotateCcw size={22} color="white" />
        </IconButton>
        <Button
          variant="prominent"
          accessibilityLabel={action}
          onPress={timer.toggle}
          style={styles.start}
        >
          <Icon size={18} color="white" fill="white" />
          <Text style={styles.action}>{action}</Text>
        </Button>
      </View>
    </View>
  )
}
const styles = StyleSheet.create({
  stack: { gap: 28, alignItems: 'center', maxWidth: 370, width: '100%', alignSelf: 'center' },
  dial: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    boxShadow: '0 16px 38px -8px #08102640',
  },
  caption: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontSize: 17, fontWeight: '600', color: '#ffe0a6' },
  time: {
    color: 'white',
    fontWeight: '300',
    letterSpacing: -3.2,
    fontVariant: ['tabular-nums'],
    maxWidth: '82%',
  },
  status: { fontSize: 15, fontWeight: '500', color: '#ffffffdc' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  action: { fontSize: 18, fontWeight: '600', color: 'white' },
  start: { width: 168, minHeight: 56, flexDirection: 'row', gap: 9 },
  reset: { width: 56, height: 56 },
})
