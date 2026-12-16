import { useEffect, useState } from 'react'
import {
  Cloud,
  Sun,
  MessageCircle,
  Settings,
  AlarmClock,
  Send,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  House,
  Star,
  User,
} from 'lucide-react'
import { Button, IconButton, Switch, TextField, TabBar, Progress, Badge } from '@prism-glass/react'
import { Player } from './music'
import dusk from '../../../assets/dusk.png'
import wave from '../../../assets/wave.png'
import bloom from '../../../assets/bloom.png'
import horizon from '../../../assets/horizon.png'
import grid from '../../../assets/grid.png'
export const scenes = [dusk, wave, bloom, grid, horizon]
export const names = ['Alpine dusk', 'Tidal', 'Silk', 'Grid', 'Horizon']
export const apps = ['Music', 'Weather', 'Photos', 'Clock', 'Messages', 'Settings'] as const
export type AppName = (typeof apps)[number]
const icons = [
  <svg viewBox="0 0 48 48" fill="white">
    <path d="M17 11Q17 9 19 9L37 5Q39 5 39 7V32C39 39 27 41 27 34Q27 30 33 29L36 28V14L20 17V36C20 43 7 45 7 38Q7 34 13 33L17 32Z" />
  </svg>,
  <>
    <Sun className="sun" fill="#ffda38" stroke="#ffda38" strokeWidth={3} />
    <Cloud className="cloud" fill="white" />
  </>,
  <>
    {Array.from({ length: 8 }, (_, i) => (
      <i
        key={i}
        style={{
          transform: 'rotate(' + i * 45 + 'deg)',
          background: 'hsl(' + ((i * 45 + 36) % 360) + ' 96% 55%)',
        }}
      />
    ))}
  </>,
  <>
    <b />
    <b />
    <b />
  </>,
  <MessageCircle fill="white" strokeWidth={1} />,
  <Settings strokeWidth={2.6} />,
]
export const items = apps.map((label, i) => ({
  label,
  value: label,
  icon: <span className={'app-icon icon' + i}>{icons[i]}</span>,
}))
function Weather() {
  const [city, set] = useState(0)
  const cities = [
    ['Lake Tahoe', 23, 'Sunny'],
    ['Reykjavík', 11, 'Cloudy'],
    ['Kyoto', 27, 'Partly cloudy'],
  ] as const
  const [name, temp, condition] = cities[city]!
  return (
    <>
      <div className="line">
        <div>
          <h2>{name}</h2>
          <span>{condition}</span>
        </div>
        {city === 0 ? <Sun size={50} /> : city === 1 ? <Cloud size={50} /> : <CloudSun size={50} />}
      </div>
      <div className="degree">{temp}°</div>
      <div className="line">
        {cities.map(([title], i) => (
          <Button key={title} aria-pressed={i === city} onClick={() => set(i)}>
            {title}
          </Button>
        ))}
      </div>
    </>
  )
}
function Messages() {
  const [value, setValue] = useState(''),
    [sent, send] = useState<string[]>([])
  return (
    <>
      <h2>
        Messages <Badge>Local demo</Badge>
      </h2>
      <p>How was the sunset?</p>
      {sent.slice(-2).map((s, i) => (
        <div key={i} className="bubble">
          {s}
        </div>
      ))}
      <form
        className="line"
        onSubmit={(e) => {
          e.preventDefault()
          if (value.trim()) {
            send([...sent, value])
            setValue('')
          }
        }}
      >
        <TextField
          aria-label="Message"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Message"
        />
        <IconButton type="submit" aria-label="Send">
          <Send size={17} />
        </IconButton>
      </form>
    </>
  )
}
function Timer() {
  const [left, set] = useState(60),
    [active, start] = useState(false)
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => set((n) => Math.max(0, n - 1)), 1000)
    return () => clearInterval(id)
  }, [active])
  useEffect(() => {
    if (!left) start(false)
  }, [left])
  return (
    <>
      <h2>
        <AlarmClock /> Timer
      </h2>
      <div className="degree">
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
      </div>
      <Progress value={1 - left / 60} label="Timer progress" />
      <div className="line">
        <Button
          onClick={() => {
            start(false)
            set(60)
          }}
        >
          Reset
        </Button>
        <Button
          onClick={() => {
            if (!left) set(60)
            start(!active)
          }}
        >
          {active ? 'Pause' : 'Start'}
        </Button>
      </div>
    </>
  )
}
function SettingsPanel() {
  const [a, setA] = useState(true),
    [b, setB] = useState(false)
  return (
    <>
      <h2>Settings</h2>
      <p className="line">
        Notifications <Switch label="Notifications" checked={a} onChange={setA} />
      </p>
      <p className="line">
        Focus <Switch label="Focus" checked={b} onChange={setB} />
      </p>
    </>
  )
}
export function Widget({ app, bg, choose }: { app: AppName; bg: number; choose: (i: number) => void }) {
  const [photo, select] = useState(bg)
  switch (app) {
    case 'Music':
      return <Player />
    case 'Weather':
      return <Weather />
    case 'Photos':
      return (
        <>
          <img className="photo" src={scenes[photo]} alt={names[photo]} />
          <div className="line">
            <IconButton
              aria-label="Previous photo"
              onClick={() => select((photo + scenes.length - 1) % scenes.length)}
            >
              <ChevronLeft />
            </IconButton>
            <Button onClick={() => choose(photo)}>Set background</Button>
            <IconButton aria-label="Next photo" onClick={() => select((photo + 1) % scenes.length)}>
              <ChevronRight />
            </IconButton>
          </div>
        </>
      )
    case 'Messages':
      return <Messages />
    case 'Clock':
      return <Timer />
    case 'Settings':
      return <SettingsPanel />
  }
}
export function Examples({ show }: { show: (n: string) => void }) {
  const [tab, set] = useState('Home')
  return (
    <>
      <h2>Components</h2>
      <div className="line">
        <Button onClick={() => show('Dialog')}>Dialog</Button>
        <Button onClick={() => show('Sheet')}>Sheet</Button>
        <Button onClick={() => show('Toast')}>Toast</Button>
      </div>
      <TextField placeholder="Type something…" aria-label="Example text field" />
      <div className="line">
        <Badge>{tab}</Badge>
        <Progress label="Step" value={tab === 'Home' ? 0.33 : tab === 'Saved' ? 0.66 : 1} />
      </div>
      <TabBar
        label="Example tabs"
        value={tab}
        onChange={set}
        items={[
          { value: 'Home', label: 'Home', icon: <House /> },
          { value: 'Saved', label: 'Saved', icon: <Star /> },
          { value: 'Profile', label: 'Profile', icon: <User /> },
        ]}
      />
    </>
  )
}
