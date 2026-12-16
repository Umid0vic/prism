import { LensStudy } from './study'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  GlassScene,
  Button,
  IconButton,
  TextField,
  Sheet,
  Dialog,
  type Optics,
} from '@prism-glass/react'
import {
  CategoryFilter,
  GlassLink,
  NavigationRail,
  SearchTrigger,
  ThemeButton,
  type Landscape,
} from './surfaces'
import { InspectorMode, useInspector } from './inspector'
import { createRoot } from 'react-dom/client'
import { ArrowRight, ArrowUpRight, Scan, BookOpen, Box, ChevronRight, Menu, Search } from 'lucide-react'
import { Playground } from './playground'
import { Hero, PrismMark, heroOptics } from './hero'
import { catalog, guideLinks, version, backgrounds } from './catalog'
import { Tile } from './demo'
import { href, navigate, route } from './router'
import { Docs } from './docs'
import './site.css'
import './shell.css'

function Brand() {
  return (
    <a className="wordmark" href={href('/')}>
      <PrismMark />
      Prism
    </a>
  )
}
const navigation = [
  ['Overview', '/'],
  ['Docs', '/docs'],
  ['Components', '/components'],
  ['Lens study', '/lens'],
  ['Playground', '/playground'],
] as const
function SearchDialog({ close }: { close: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    // showModal focuses the first button after React's initial commit.
    input.current?.focus()
  }, [])
  const [query, filter] = useState(''),
    [active, highlight] = useState(0)
  const results = [
    ...guideLinks,
    { path: '/components', name: 'All components', group: 'Pages' },
    { path: '/lens', name: 'Lens study', group: 'Pages' },
    { path: '/playground', name: 'Playground', group: 'Pages' },
  ].filter((g) =>
    (g.name + g.group)
      .toLowerCase()
      .replaceAll(' ', '')
      .includes(query.toLowerCase().replaceAll(' ', '')),
  )
  useEffect(() => {
    ref.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [active, query])
  function visit(path: string) {
    close()
    navigate(path)
  }
  return (
    <Dialog open label="Search Prism" className="finder site-popup" onClose={close}>
      <div className="search-field">
        <Search size={20} />
        <TextField
          ref={input}
          role="combobox"
          aria-controls="search-results"
          aria-expanded="true"
          aria-activedescendant={results[active] ? 'result-' + active : undefined}
          aria-label="Search documentation"
          placeholder="Search guides and components…"
          value={query}
          onChange={(e) => {
            filter(e.target.value)
            highlight(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[active]) visit(results[active].path)
            if (results.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
              e.preventDefault()
              highlight((active + results.length + (e.key === 'ArrowDown' ? 1 : -1)) % results.length)
            }
          }}
        />
      </div>
      <div ref={ref} id="search-results" role="listbox" aria-label="Pages">
        {results.map((r, i) => (
          <Button
            id={'result-' + i}
            role="option"
            tabIndex={-1}
            aria-selected={i === active}
            key={r.path}
            onClick={() => visit(r.path)}
          >
            {r.group === 'Guide' ? <BookOpen size={16} /> : <Box size={16} />}
            {r.name}
            <small>{r.group}</small>
          </Button>
        ))}
        {!results.length && <p>No results for “{query}”</p>}
      </div>
    </Dialog>
  )
}
function MenuSheet({
  open,
  close,
  children,
}: {
  open: boolean
  close: () => void
  children: ReactNode
}) {
  return (
    <Sheet open={open} label="Navigation" onClose={close} className="mobile-menu site-popup">
      <Brand />
      <nav aria-label="Main">{children}</nav>
    </Sheet>
  )
}
function Header({ path, dark, toggle }: { path: string; dark: boolean; toggle: () => void }) {
  const [search, show] = useState(false),
    [menu, expand] = useState(false)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!document.querySelector('dialog[open]:not(.finder)')) show((s) => !s)
      }
      if (e.key === 'Escape') expand(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const { inspecting, toggle: inspect } = useInspector()
  useEffect(() => {
    expand(false)
    show(false)
  }, [path])
  const links = navigation.map(([title, url]) => (
    <a
      key={url}
      aria-current={(url === '/' ? url === path : path.startsWith(url)) ? 'page' : undefined}
      href={href(url)}
      onClick={() => expand(false)}
    >
      {title}
      {title === 'Playground' && <ArrowUpRight size={14} />}
    </a>
  ))
  return (
    <header className="site-bar">
      <div className="brand-lockup">
        <Brand />
        <a className="version" href={href('/docs')}>
          v{version.split('.').slice(0, 2).join('.')}
        </a>
      </div>
      <NavigationRail>{links}</NavigationRail>
      <div className="utilities">
        <SearchTrigger open={() => show(true)} />
        <ThemeButton dark={dark} toggle={toggle} />
        <Button
          className="inspect-button"
          aria-label="Inspect UI"
          title="Inspect the Prism components on this page"
          aria-pressed={inspecting}
          onClick={inspect}
        >
          <Scan size={18} />
          <span>Inspect</span>
        </Button>
        <IconButton
          data-prism="MenuSheet"
          className="mobile-nav"
          aria-label="Menu"
          aria-expanded={menu}
          onClick={() => expand(true)}
        >
          <Menu size={21} />
        </IconButton>
      </div>
      <MenuSheet open={menu} close={() => expand(false)}>
        {links}
      </MenuSheet>
      {search && <SearchDialog close={() => show(false)} />}
    </header>
  )
}
type Material = {
  scene: Landscape
  choose: (s: Landscape) => void
  settings: Optics
  set: (o: Optics) => void
}
function Home(props: Material) {
  return (
    <>
      <Hero {...props} />
      <section className="featured">
        <div className="section-heading">
          <h2>Components</h2>
          <GlassLink to="/components" className="view-all">
            View all <ArrowRight size={16} />
          </GlassLink>
        </div>
        <div className="tiles">
          {catalog.slice(0, 6).map((item) => (
            <Tile key={item.id} item={item} />
          ))}
        </div>
      </section>
      <section className="jump">
        <div>
          <h2>Explore the optics</h2>
          <p>Move a lens over a grid and compare it with standard blur.</p>
        </div>
        <GlassLink className="action-dark" to="/playground?compare">
          Compare effects <ArrowRight size={18} />
        </GlassLink>
      </section>
    </>
  )
}
function Components() {
  const [category, choose] = useState('All')
  return (
    <section className="catalog">
      <h1>Components</h1>
      <p>Try the controls here. Open a component for its props and code.</p>
      <CategoryFilter value={category} choose={choose} />
      <div className="tiles">
        {catalog
          .filter((c) => category === 'All' || category === c.category)
          .map((item) => (
            <Tile key={item.id} item={item} />
          ))}
      </div>
    </section>
  )
}
function SiteScene({
  scene,
  settings,
  dark,
  path,
  children,
}: {
  scene: Landscape
  settings: Optics
  dark: boolean
  path: string
  children: ReactNode
}) {
  return (
    <GlassScene
      src={backgrounds[scene]}
      optics={settings}
      className="site"
      data-layout={path === '/' ? 'home' : path.startsWith('/docs') ? 'docs' : 'other'}
      data-landscape={scene}
      data-theme={dark ? 'dark' : 'light'}
    >
      {children}
    </GlassScene>
  )
}
function Site() {
  const [path, to] = useState(route)
  const [dark, toggle] = useState(() => {
    try {
      return localStorage.getItem('prism-theme') === 'dark'
    } catch {
      return false
    }
  })
  useEffect(() => {
    const change = () => {
      to(route())
      window.scrollTo(0, 0)
    }
    const visit = (e: MouseEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
        return
      const link = (e.target as Element).closest('a')
      if (
        !link ||
        link.hasAttribute('download') ||
        link.target ||
        !link.getAttribute('href')?.startsWith('/')
      )
        return
      e.preventDefault()
      navigate(link.pathname + link.search)
    }
    window.addEventListener('popstate', change)
    window.addEventListener('hashchange', change)
    document.addEventListener('click', visit)
    return () => {
      window.removeEventListener('popstate', change)
      window.removeEventListener('hashchange', change)
      document.removeEventListener('click', visit)
    }
  }, [])
  useEffect(() => {
    const title =
      guideLinks.find((c) => c.path === path)?.name ?? navigation.find(([, p]) => p === path)?.[0]
    document.title =
      path === '/'
        ? 'Prism · Liquid Glass for React & React Native'
        : (title ?? 'Page unavailable') + ' · Prism'
  }, [path])
  useEffect(() => {
    try {
      localStorage.setItem('prism-theme', dark ? 'dark' : 'light')
    } catch {
      /* Storage is optional. */
    }
  }, [dark])
  const [picked, choose] = useState<Landscape>()
  const scene = picked ?? (dark ? 'dusk' : 'alps')
  const [settings, set] = useState<Optics>(heroOptics)
  if (path === '/playground') return <Playground />
  return (
    <SiteScene scene={scene} settings={settings} dark={dark} path={path}>
      <InspectorMode path={path}>
        <div className="container">
          <Header
            path={path}
            dark={dark}
            toggle={() => {
              choose(undefined)
              toggle(!dark)
            }}
          />
          <main key={path}>
            {path === '/lens' ? (
              <LensStudy />
            ) : path === '/' ? (
              <Home {...{ scene, choose, settings, set }} />
            ) : path === '/components' ? (
              <Components />
            ) : guideLinks.some((g) => g.path === path) ? (
              <Docs path={path} />
            ) : (
              <section className="catalog">
                <h1>Page unavailable</h1>
                <a href={href('/')}>Back to Prism</a>
              </section>
            )}
          </main>
          <footer className="site-foot">
            <Brand />
            <a href="https://github.com/Umid0vic/prism">
              GitHub <ArrowUpRight size={15} aria-hidden="true" />
            </a>
            <a href={href('/docs')}>Documentation</a>
            <a href={href('/playground')}>
              Playground <ChevronRight size={15} />
            </a>
          </footer>
        </div>
      </InspectorMode>
    </SiteScene>
  )
}
createRoot(document.getElementById('root')!).render(<Site />)
