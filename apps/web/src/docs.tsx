import { Button, Glass, IconButton } from '@prism-glass/react'
import { PlatformTabs, PreviewTabs } from './surfaces'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Clipboard,
  Download,
  Image as ImageIcon,
  List,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import type { Optics } from '@prism-glass/core'
declare global {
  interface Window {
    prismArchives?: Record<string, string>
  }
}
import { backgrounds, catalog, guideLinks, version, type Background, type Entry } from './catalog'
import { Preview, showcase } from './demo'
import { assetName, example, type Platform } from './example'
import { Tune } from './hero'
import { href } from './router'
import './docs.css'

export function Code({ value, file }: { value: string; file: string }) {
  const ref = useRef<HTMLElement>(null)
  const [status, notify] = useState('Copy')
  useEffect(() => {
    if (status !== 'Copy') {
      const id = setTimeout(() => notify('Copy'), 2100)
      return () => clearTimeout(id)
    }
  }, [status])
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      notify('Copied')
    } catch {
      window.getSelection()?.selectAllChildren(ref.current!)
      notify(document.execCommand('copy') ? 'Copied' : 'Selected')
    }
  }
  return (
    <div className="snippet">
      <div className="file">
        <span>{file}</span>
        <button onClick={copy} aria-label={'Copy ' + file}>
          {status === 'Copied' ? <Check size={15} /> : <Clipboard size={15} />}
          {status}
        </button>
      </div>
      <pre>
        <code ref={ref}>
          {value
            .split(
              /('[^'\n]*'|"[^"\n]*"|\b(?:import|from|const|function|return|true|false|export|default|npm|npx)\b|\b[A-Z]\w*\b|\b\d+(?:\.\d+)?\b)/g,
            )
            .map((token, i) =>
              i % 2 ? (
                <span
                  className={/['"]/.test(token) ? 'quoted' : /^[A-Z]/.test(token) ? 'tag' : 'keyword'}
                  key={i}
                >
                  {token}
                </span>
              ) : (
                token
              ),
            )}
        </code>
      </pre>
    </div>
  )
}
function Inspector({
  item,
  platform,
  set,
}: {
  item: Entry
  platform: Platform
  set: (p: Platform) => void
}) {
  const [mode, view] = useState<'Live' | 'Code'>('Live'),
    [bg, choose] = useState<Background>(item.bg)
  const [settings, tune] = useState<Optics>(showcase),
    [expanded, toggle] = useState(false)
  const bgs = Array.from(
    new Set<Background>([item.bg, 'petal', 'surf', 'cloud', 'grid', 'alps', 'horizon']),
  )
  return (
    <div className="inspector">
      <div className="inspect-bar">
        <PreviewTabs mode={mode} view={view} />
        {mode === 'Live' ? (
          <Button
            className="settings-button"
            aria-expanded={expanded}
            onClick={() => toggle(!expanded)}
          >
            <SlidersHorizontal size={15} /> Optics
          </Button>
        ) : (
          <PlatformTabs platform={platform} set={set} />
        )}
      </div>
      {mode === 'Live' ? (
        <>
          <Preview item={item} bg={bg} settings={settings} />
          {expanded && (
            <div className="inspect-tune" data-prism="Tune">
              <Tune settings={settings} set={tune} />
              <IconButton aria-label="Reset optics" title="Reset optics" onClick={() => tune(showcase)}>
                <RotateCcw size={16} />
              </IconButton>
            </div>
          )}
          <div className="choices">
            <span>Background</span>
            {bgs.map((b) => (
              <button
                key={b}
                style={{ backgroundImage: 'url(' + backgrounds[b] + ')' }}
                aria-label={b}
                onClick={() => choose(b)}
                aria-pressed={bg === b}
              />
            ))}
          </div>
        </>
      ) : (
        <>
          <Code file="Example.tsx" value={example(item.id, platform, bg, settings)} />
          <div className="code-foot">
            <span>
              Minimal usage with your current optics. Save the image{' '}
              {platform === 'React' ? 'in public/' : 'beside Example.tsx'}.
            </span>
            <a download={assetName(bg)} href={backgrounds[bg]}>
              <ImageIcon size={15} />
              {assetName(bg)}
            </a>
          </div>
        </>
      )}
    </div>
  )
}
function Props({ rows }: { rows: [string, string, string][] }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Property</th>
            <th>Type</th>
            <th>Behavior</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, type, desc]) => (
            <tr key={name}>
              <td>
                <code>{name}</code>
              </td>
              <td>
                <code>{type}</code>
              </td>
              <td>{desc}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
function Jump({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a className="doc-action" href={href(to)}>
      {children}
      <ArrowRight size={16} />
    </a>
  )
}
function Install({ platform, set }: { platform: Platform; set: (p: Platform) => void }) {
  const web = platform === 'React'
  const files = ['core', web ? 'react' : 'native'].map(
    (name) => 'prism-glass-' + name + '-' + version + '.tgz',
  )
  return (
    <>
      <p className="lead">Install Prism for {platform} and build a scene with a refractive card.</p>
      <PlatformTabs platform={platform} set={set} />
      <h2>Install the packages</h2>
      <p>
        {web
          ? 'Use a React 19 project with React DOM and an ESM bundler.'
          : 'Start with an Expo SDK 55 app using React Native 0.83 and React 19.'}{' '}
        Download both archives into your project root. Keep them alongside your lockfile for
        reproducible installs.
      </p>
      <div className="downloads">
        {files.map((f) => (
          <a key={f} href={window.prismArchives?.[f] ?? '/packages/' + f} download={f}>
            <Download size={16} />
            {f}
          </a>
        ))}
      </div>
      <Code
        file="Terminal"
        value={
          (!web
            ? 'npx expo install @shopify/react-native-skia expo-glass-effect expo-blur @react-native-community/slider react-native-reanimated react-native-worklets react-native-gesture-handler react-native-safe-area-context\n'
            : '') +
          'npm install ' +
          files.map((f) => './' + f).join(' ')
        }
      />
      {!web && (
        <p>
          Rebuild the development client after you add the native modules. For a full example, open the{' '}
          <a href="https://github.com/Umid0vic/prism/tree/main/apps/mobile">React Native demo app</a>.
        </p>
      )}
      <h2>Render a card</h2>
      <p>
        Save{' '}
        <a href={backgrounds.dusk} download="dusk.png">
          dusk.png
        </a>{' '}
        {web ? 'in your public directory' : 'next to the example'}. A scene supplies an image for every
        lens inside it. The card samples that image while the text stays sharp.
      </p>
      <Code file="Example.tsx" value={example('card', platform, 'dusk', showcase)} />
      <h2>Try a component</h2>
      <p>
        Use the Optics control to change the material. The Code tab generates a minimal example for the
        selected platform.
      </p>
      <Inspector item={catalog[0]!} platform={platform} set={set} />
      <Jump to="/components">Browse all components</Jump>
    </>
  )
}
function OpticsGuide({ platform, set }: { platform: Platform; set: (p: Platform) => void }) {
  return (
    <>
      <p className="lead">
        A convex face magnifies the center of the image. A curved shoulder redirects light near the
        edge.
      </p>
      <Inspector item={catalog.find((i) => i.id === 'glass')!} platform={platform} set={set} />
      <h2>How the layers work</h2>
      <p>
        Open the lens study and drag the glass across the horizon. Start with <strong>Blur</strong> to
        see light scatter across the boundary. Choose <strong>Refraction</strong> to keep the middle
        sharp and bend the line just inside the rim. The curved surface can send a ray past the optical
        axis, so a thin strip of sky appears along the bottom.
      </p>
      <p>
        <strong>Glass</strong> adds an image reflection and directional highlights. Move the pointer or
        press the surface to change the light. Choose <strong>Player</strong> to see how local contrast
        and scattering protect the text. Icons and labels render last, outside the shader.
      </p>
      <Jump to="/lens">Try the lens study</Jump>
      <h2>Material settings</h2>
      <p>
        Set <code>optics</code> on a scene or override individual values on a surface. The table shows
        library defaults. Live examples use a clearer preset.
      </p>
      <Props
        rows={[
          ['refraction', '0–1', '0.72 · Distance sampled along the refracted ray.'],
          ['depth', '0–1', '0.62 · Relative width of the curved shoulder.'],
          ['magnification', '0–1', '0.08 · Center enlargement, up to 2× at full refraction.'],
          ['dispersion', '0–1', '0.24 · Channel separation along the edge normal.'],
          ['blur', '0–32', '8 · Blur radius in logical pixels, tapering at the edge.'],
          ['specular', '0–1', '0.8 · Strength of rim glints and reflections.'],
          ['adaptive', 'boolean', 'true · Reduce bright areas beneath white text.'],
        ]}
      />
      <h2>Choosing a backdrop</h2>
      <p>
        WebGL2 and Skia use the registered image as the optical source. They cannot see siblings painted
        on top of it. Use a same-origin or CORS-readable image on web. For a moving surface, call the
        callback from <code>useInvalidateGlass()</code> after changing a transform. On native, pass it
        to the scroll view’s <code>onScroll</code>.
      </p>
      <p>
        For live DOM content, omit the scene. Chromium can use an SVG displacement map. Other browsers
        fall back to backdrop blur or a dark fill. On native, <code>mode="system"</code> prefers system
        glass on supported iOS devices. Expo blur requires a blur target on Android 12 and newer.
        Unsupported devices get a tinted surface.
      </p>
      <Jump to="/playground?compare">Compare blur and refraction</Jump>
    </>
  )
}
function Accessibility() {
  return (
    <>
      <p className="lead">Make sure each action remains recognizable as the backdrop changes.</p>
      <h2>Contrast and transparency</h2>
      <p>
        Adaptive contrast attenuates bright areas under white content. Check each background and text
        size. For small labels, add a darker tint or set <code>mode="solid"</code>. On iOS and browsers
        with reduced transparency enabled, Prism uses an opaque surface.
      </p>
      <h2>Focus and keyboard</h2>
      <p>
        Use native button and field props. Give icon buttons an explicit accessible name, pair inputs
        with labels and keep the focus indicator visible. Test Space on switches, arrow keys on sliders
        and Escape on modal panels. Keep keyboard actions available for interactions that rely on
        dragging.
      </p>
      <h2>Motion</h2>
      <p>
        Reduced motion disables spring presses and pointer-following light. On native, use{' '}
        <code>useReducedMotion()</code> when adding animations around Prism components. Keep the final
        state readable at rest.
      </p>
      <h2>Touch and screen readers</h2>
      <p>
        Allow at least 44 logical pixels of touch area. Test labels, states and announcements with
        VoiceOver and TalkBack. Prefer a persistent message when someone needs to take action.
      </p>
      <Jump to="/docs/button">Try a button</Jump>
    </>
  )
}
function OnThisPage({ index, component }: { index: number; component: boolean }) {
  return (
    <Glass
      className="toc"
      radius={22}
      data-prism="OnThisPage"
      role="navigation"
      aria-label="On this page"
    >
      <strong>On this page</strong>
      {[
        'Overview',
        ...(component
          ? ['Usage', 'Props', 'Rendering']
          : index === 0
            ? ['Install the packages', 'Render a card', 'Try a component']
            : index === 1
              ? ['How the layers work', 'Material settings', 'Choosing a backdrop']
              : [
                  'Contrast and transparency',
                  'Focus and keyboard',
                  'Motion',
                  'Touch and screen readers',
                ]),
      ].map((s, i) => (
        <Button
          key={s}
          onClick={() =>
            document.querySelectorAll('.article > h1,.article > h2')[i]?.scrollIntoView({
              behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
            })
          }
        >
          {s}
        </Button>
      ))}
    </Glass>
  )
}
function DocNavigation({ path }: { path: string }) {
  const [menu, toggle] = useState(false)
  return (
    <aside data-expand={menu}>
      <Button
        className="doc-menu"
        data-prism="DocNavigation"
        onClick={() => toggle(!menu)}
        aria-expanded={menu}
      >
        <List size={17} />
        Browse documentation
      </Button>
      <Glass radius={28} className="doc-rail" data-prism="DocNavigation">
        <nav aria-label="Documentation">
          {['Guides', 'Components'].map((title, i) => (
            <section key={title}>
              <strong>{title}</strong>
              {guideLinks
                .filter((g) => (g.group === 'Guide') === (i === 0))
                .map((g) => (
                  <a
                    key={g.path}
                    href={href(g.path)}
                    aria-current={path === g.path ? 'page' : undefined}
                    onClick={() => toggle(false)}
                  >
                    {g.name}
                  </a>
                ))}
            </section>
          ))}
        </nav>
      </Glass>
    </aside>
  )
}
export function Docs({ path }: { path: string }) {
  const [platform, set] = useState<Platform>(() => {
    try {
      return sessionStorage.getItem('prism-platform') === 'React Native' ? 'React Native' : 'React'
    } catch {
      return 'React'
    }
  })
  useEffect(() => {
    try {
      sessionStorage.setItem('prism-platform', platform)
    } catch {
      /* optional */
    }
  }, [platform])
  const props = { platform, set }
  const index = guideLinks.findIndex((g) => g.path === path)
  const current = guideLinks[index]!,
    prev = guideLinks[index - 1],
    next = guideLinks[index + 1]
  const item = catalog.find((c) => '/docs/' + c.id === path)
  return (
    <div className="docs">
      <DocNavigation path={path} />
      <article className="article">
        <div className="crumb">
          <a href={href(item ? '/components' : '/docs')}>{item ? 'Components' : 'Documentation'}</a>
          <ChevronRight size={14} />
          {current.group === 'Guide' ? current.name : current.group}
        </div>
        <h1>{current.name}</h1>
        {item ? (
          <>
            <p className="lead">{item.summary}</p>
            <Inspector {...props} item={item} />
            <h2>Usage</h2>
            <p>{item.tip}</p>
            <Jump to="/docs">Installation guide</Jump>
            <h2>Props</h2>
            <Props rows={item.props} />
            <h2>Rendering</h2>
            <p>
              Live previews use React on the web. Open Code to choose React Native. Standalone glass
              surfaces sample the scene image. Foreground controls inside a panel share that panel’s
              glass.
            </p>
            <Jump to="/docs/optics">Explore optics</Jump>
          </>
        ) : index === 0 ? (
          <Install {...props} />
        ) : index === 1 ? (
          <OpticsGuide {...props} />
        ) : (
          <Accessibility />
        )}
        <nav className="next">
          {prev && (
            <a href={href(prev.path)}>
              <ArrowLeft size={17} />
              {prev.name}
            </a>
          )}
          {next && (
            <a href={href(next.path)}>
              {next.name}
              <ArrowRight size={17} />
            </a>
          )}
        </nav>
      </article>
      <OnThisPage index={index} component={!!item} />
    </div>
  )
}
