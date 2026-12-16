import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { cover } from '@prism-glass/core'
import { href } from './router'
import { CodeXml, RotateCcw, SlidersHorizontal, Columns2, Check, Copy, X, Layers } from 'lucide-react'
import {
  GlassScene,
  Glass,
  Card,
  Button,
  Dock,
  Dialog,
  Sheet,
  Toast,
  SegmentedControl,
  IconButton,
  Switch,
  Slider,
  defaults,
  useInvalidateGlass,
  type Optics,
} from '@prism-glass/react'
import '@fontsource-variable/inter/index.css'
import '@prism-glass/react/glass.css'
import './style.css'
import { Widget, Examples, items, names, scenes, type AppName } from './widgets'

export const sliders = [
  ['refraction', 'Refraction'],
  ['dispersion', 'Dispersion'],
  ['blur', 'Blur'],
  ['specular', 'Specular'],
  ['depth', 'Depth'],
  ['magnification', 'Magnification'],
] as const
const pages = ['Playground', 'Components', 'Docs'].map((value) => ({ value, label: value }))
function Controls({
  settings,
  set,
  bg,
  choose,
}: {
  settings: Optics
  set: (o: Optics) => void
  bg: number
  choose: (n: number) => void
}) {
  return (
    <>
      <div className="line">
        <h2>
          <SlidersHorizontal size={19} />
          Optics
        </h2>
        <IconButton aria-label="Reset optics" title="Reset optics" onClick={() => set(defaults)}>
          <RotateCcw size={17} />
        </IconButton>
      </div>
      {sliders.map(([key, label]) => {
        const isBlur = key === 'blur',
          value = Math.round((settings[key] ?? defaults[key]) * (isBlur ? 1 : 100))
        return (
          <label key={key}>
            <span className="line">
              {label}
              <output>
                {value}
                {isBlur ? ' px' : '%'}
              </output>
            </span>
            <Slider
              label={label}
              value={value}
              max={isBlur ? 32 : 100}
              onChange={(v) => set({ ...settings, [key]: isBlur ? v : v / 100 })}
            />
          </label>
        )
      })}
      <div className="line">
        Adaptive contrast
        <Switch
          checked={settings.adaptive}
          label="Adaptive contrast"
          onChange={(adaptive) => set({ ...settings, adaptive })}
        />
      </div>
      <div className="backgrounds">
        Background
        <div className="line">
          {scenes.map((src, i) => (
            <button
              key={src}
              style={{ backgroundImage: 'url(' + src + ')' }}
              aria-label={names[i]}
              title={names[i]}
              aria-pressed={bg === i}
              onClick={() => choose(i)}
            >
              {i === bg && <Check size={16} strokeWidth={3} />}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
function Stage({
  app,
  bg,
  choose,
  page,
  show,
}: {
  app: AppName
  bg: number
  choose: (n: number) => void
  page: string
  show: (v: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null),
    drag = useRef<number[] | null>(null)
  const invalidate = useInvalidateGlass()
  const offset = useRef([0, 0])
  function place(x: number, y: number) {
    const el = ref.current!
    const b = el.getBoundingClientRect()
    const left = b.left - offset.current[0]!,
      top = b.top - offset.current[1]!
    x = Math.max(8 - left, Math.min(innerWidth - b.width - left - 8, x))
    y = Math.max(8 - top, Math.min(innerHeight - b.height - top - 8, y))
    offset.current = [x, y]
    el.style.transform = 'translate(' + x + 'px,' + y + 'px)'
    invalidate?.()
  }
  useEffect(() => {
    const reset = () => place(0, 0)
    window.addEventListener('resize', reset)
    return () => window.removeEventListener('resize', reset)
  }, [])
  function start(e: PointerEvent<HTMLDivElement>) {
    if (e.button || (e.target as HTMLElement).closest('input,button,form')) return
    drag.current = [e.clientX - offset.current[0]!, e.clientY - offset.current[1]!]
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  return (
    <Card
      ref={ref}
      radius={52}
      className={'widget ' + (page === 'Components' ? 'examples' : app)}
      onDoubleClick={(e) => {
        if (!(e.target as HTMLElement).closest('input,button')) place(0, 0)
      }}
      onPointerDown={start}
      onPointerMove={(e) => {
        if (drag.current) place(e.clientX - drag.current[0]!, e.clientY - drag.current[1]!)
      }}
      onLostPointerCapture={() => (drag.current = null)}
    >
      <div className="grip" title="Drag to move · Double-click to center" />
      {page === 'Components' ? <Examples show={show} /> : <Widget app={app} bg={bg} choose={choose} />}
    </Card>
  )
}
function Comparison({ src }: { src: string }) {
  const [size, resize] = useState([innerWidth, innerHeight] as const)
  useEffect(() => {
    const onResize = () => resize([innerWidth, innerHeight])
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const [w, h] = size
  const [natural, dimensions] = useState({ width: 1586, height: 992 })
  useEffect(() => {
    const image = new Image()
    image.onload = () => dimensions({ width: image.naturalWidth, height: image.naturalHeight })
    image.src = src
    return () => {
      image.onload = null
    }
  }, [src])
  const fit = cover(natural, { width: w, height: h })
  const width = Math.min(w <= 900 ? w * 0.5 - 48 : (w - 390) * 0.41, 280),
    height = Math.min(h * 0.32, 240)
  const x = w * 0.55 - width / 2,
    y = h * 0.49 - height / 2
  return (
    <section className="pair">
      {(['blur', 'liquid'] as const).map((mode) => (
        <div key={mode}>
          <div
            className="specimen"
            style={{
              width: width + 24,
              height: height + 24,
              backgroundImage: 'url(' + src + ')',
              backgroundSize: fit.width + 'px ' + fit.height + 'px',
              backgroundPosition: fit.x - x + 12 + 'px ' + (fit.y - y + 12) + 'px',
            }}
          >
            <Glass
              mode={mode}
              radius={Math.min(54, width * 0.3)}
              style={{ width, height }}
              sampleAt={[x, y]}
            />
          </div>
          <strong>{mode === 'blur' ? 'Standard blur' : 'Liquid Glass'}</strong>
        </div>
      ))}
    </section>
  )
}
function Code({ settings }: { settings: Optics }) {
  const [platform, set] = useState('React'),
    [copied, mark] = useState(false)
  const web = platform === 'React'
  const code = web
    ? `import { GlassScene, Card } from '@prism-glass/react'
import '@prism-glass/react/glass.css'

export function Preview() {
  return (
    <GlassScene src="/dusk.png" optics={${JSON.stringify(settings, null, 2)}}>
      <Card radius={52} style={{ padding: 28 }}>
        Afterglow
      </Card>
    </GlassScene>
  )
}`
    : `import { GlassScene, Card } from '@prism-glass/native'
import { Text } from 'react-native'

export function Preview() {
  return (
    <GlassScene source={require('./dusk.png')}
      optics={${JSON.stringify(settings, null, 2)}}>
      <Card radius={52} style={{ padding: 28 }}>
        <Text style={{ color: 'white' }}>Afterglow</Text>
      </Card>
    </GlassScene>
  )
}`
  const pre = useRef<HTMLPreElement>(null)
  return (
    <>
      <h2>Glass surface</h2>
      <SegmentedControl
        label="Platform"
        value={platform}
        onChange={(v) => {
          set(v)
          mark(false)
        }}
        items={['React', 'React Native'].map((value) => ({ value, label: value }))}
      />
      <pre ref={pre}>{code}</pre>
      <Button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code)
            mark(true)
          } catch {
            window.getSelection()?.selectAllChildren(pre.current!)
          }
        }}
      >
        {copied ? <Check /> : <Copy />}
        {copied ? 'Copied' : 'Copy code'}
      </Button>
    </>
  )
}
export function Playground() {
  const comparing = location.href.endsWith('?compare')
  const [settings, set] = useState<Optics>(comparing ? { ...defaults, blur: 0 } : defaults),
    [bg, choose] = useState(comparing ? 3 : 0),
    [app, open] = useState<AppName>('Music')
  const [page, go] = useState('Playground'),
    [overlay, show] = useState(''),
    [compare, toggle] = useState(comparing)
  const props = { settings, set, bg, choose }
  const close = () => show('')
  return (
    <GlassScene src={scenes[bg]!} optics={settings} className="playground">
      <header>
        <a className="brand" href={href('/')} title="Back to Prism">
          <Layers size={32} strokeWidth={2.2} />
          Liquid Glass
        </a>
        <SegmentedControl
          className="nav"
          items={pages}
          value={page}
          label="Navigation"
          onChange={(p) => {
            if (p === 'Docs') window.location.href = href('/docs')
            else {
              go(p)
              toggle(false)
            }
          }}
        />
        <Glass className="code" radius={50}>
          <Button onClick={() => show('View code')} aria-label="View code">
            <CodeXml size={19} />
            <span>View code</span>
          </Button>
        </Glass>
      </header>
      <main>
        <Glass className="controls" radius={29}>
          <Controls {...props} />
        </Glass>
        <div className="stage">
          {compare ? (
            <Comparison src={scenes[bg]!} />
          ) : (
            <Stage key={page + app} {...{ app, bg, choose, page, show }} />
          )}
        </div>
      </main>
      <footer>
        <Glass className="mobile-optics" radius={50}>
          <IconButton aria-label="Optics" onClick={() => show('Optics')}>
            <SlidersHorizontal size={19} />
          </IconButton>
        </Glass>
        <Dock
          label="Demos"
          items={items}
          value={app}
          onChange={(v) => {
            open(v)
            go('Playground')
            toggle(false)
          }}
        />
        <Glass className="compare" radius={50}>
          <Button
            aria-label={compare ? 'Exit comparison' : 'Compare'}
            aria-pressed={compare}
            onClick={() => toggle(!compare)}
          >
            {compare ? <X size={18} /> : <Columns2 size={17} />}
            <span>{compare ? 'Exit comparison' : 'Compare'}</span>
          </Button>
        </Glass>
      </footer>
      <Dialog label={overlay} open={['View code', 'Dialog'].includes(overlay)} onClose={close}>
        {overlay === 'View code' ? (
          <Code settings={settings} />
        ) : (
          <>
            <h2>Dialog</h2>
            <p>A modal with keyboard focus containment and Escape dismissal.</p>
            <Button onClick={close}>Done</Button>
          </>
        )}
      </Dialog>
      <Sheet open={overlay === 'Sheet' || overlay === 'Optics'} onClose={close} label={overlay}>
        {overlay === 'Optics' ? (
          <div className="sheet-controls">
            <Controls {...props} />
          </div>
        ) : (
          <>
            <h2>Sheet</h2>
            <p>A floating panel for contextual actions.</p>
            <Button onClick={close}>Done</Button>
          </>
        )}
      </Sheet>
      {overlay === 'Toast' && (
        <Toast className="notice" onDismiss={close}>
          <Check size={18} /> Changes saved
        </Toast>
      )}
    </GlassScene>
  )
}
