import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Button, Dialog, Glass, SegmentedControl } from '@prism-glass/react'
import { ArrowUpRight, Scan } from 'lucide-react'
import controls from './surfaces.tsx?excerpts'
import hero from './hero.tsx?excerpts'
import main from './main.tsx?excerpts'
import study from './study.tsx?excerpts'
import docs from './docs.tsx?excerpts'
import { Code } from './docs'
import { catalog } from './catalog'
import { example } from './example'
import { showcase } from './demo'
import { href } from './router'

const sources: Record<string, Record<string, string>> = { surfaces: controls, hero, main, docs, study }
const parts: Record<string, [string, string, string?]> = {
  SiteScene: ['GlassScene', 'glass-scene', 'main'],
  OnThisPage: ['Glass + Button', 'glass', 'docs'],
  DocNavigation: ['Glass + Button', 'glass', 'docs'],
  LayerPicker: ['SegmentedControl', 'segmented-control', 'study'],
  MenuSheet: ['Sheet', 'sheet', 'main'],
  GlassLink: ['Glass', 'glass'],
  NavigationRail: ['Glass + useNavigationLens', 'glass'],
  ScenePicker: ['Glass + IconButton', 'icon-button'],
  SearchTrigger: ['Button', 'button'],
  SearchDialog: ['Dialog + TextField', 'dialog', 'main'],
  ThemeButton: ['IconButton', 'icon-button'],
  Crystal: ['Glass + useNavigationLens', 'glass', 'hero'],
  CategoryFilter: ['SegmentedControl', 'segmented-control'],
  PreviewTabs: ['SegmentedControl', 'segmented-control'],
  PlatformTabs: ['SegmentedControl', 'segmented-control'],
  Tune: ['Slider + Switch', 'slider', 'hero'],
}
function sourceFor(id: string) {
  const component = catalog.find((c) => c.id === id)
  if (component) {
    return {
      title: component.name,
      source: example(component.id, 'React', component.bg, showcase),
      file: 'Example.tsx',
      link: component.id,
      description: 'Minimal usage with the gallery settings.',
    }
  }
  const [name, link, file = 'surfaces'] = parts[id]!
  return {
    title: id,
    source: sources[file]![id]!,
    file: file + '.tsx',
    link,
    description: 'Source excerpt from this site using ' + name + '.',
  }
}

function SourceDialog({ selected, close }: { selected: string; close: () => void }) {
  const [active, show] = useState(selected)
  const info = sourceFor(active)
  const hasScene = Boolean(parts[selected]) && selected !== 'LayerPicker'
  return (
    <Dialog open label="Component source" className="site-popup source-popup" onClose={close}>
      <h2>{info.title}</h2>
      <p>{info.description}</p>
      {hasScene && (
        <SegmentedControl
          className="source-parts"
          label="Source file"
          value={active}
          onChange={show}
          items={[
            { label: 'Component', value: selected },
            ...(selected === 'SearchTrigger' ? [{ label: 'Dialog', value: 'SearchDialog' }] : []),
            { label: 'Site scene', value: 'SiteScene' },
          ]}
        />
      )}
      <Code key={active} file={info.file} value={info.source} />
      <a className="inspect-docs" href={href('/docs/' + info.link)} onClick={close}>
        Open documentation <ArrowUpRight size={17} />
      </a>
    </Dialog>
  )
}

const InspectContext = createContext({ inspecting: false, toggle: () => {} })
export const useInspector = () => useContext(InspectContext)

export function InspectorMode({ children, path }: { children: ReactNode; path: string }) {
  const [inspecting, enable] = useState(false)
  const [selected, select] = useState<string>()
  const [focus, point] = useState<string>()
  useEffect(() => {
    select(undefined)
    enable(false)
  }, [path])
  useEffect(() => {
    if (!inspecting) return
    const target = (e: Event) =>
      e.target instanceof Element ? e.target.closest<HTMLElement>('[data-prism]') : null
    function hover(e: Event) {
      point(target(e)?.dataset.prism)
    }
    function block(e: Event) {
      if (target(e)) e.stopPropagation()
    }
    function pick(e: Event) {
      const id = target(e)?.dataset.prism
      if (!id) return
      e.preventDefault()
      e.stopPropagation()
      enable(false)
      select(id)
    }
    function keyboard(e: KeyboardEvent) {
      if (e.key === 'Enter' || e.key === ' ') pick(e)
      if (e.key === 'Escape') enable(false)
    }
    document.addEventListener('pointerover', hover)
    document.addEventListener('focusin', hover)
    document.addEventListener('keydown', keyboard, true)
    document.addEventListener('pointerdown', block, true)
    document.addEventListener('click', pick, true)
    return () => {
      document.removeEventListener('pointerover', hover)
      document.removeEventListener('focusin', hover)
      document.removeEventListener('keydown', keyboard, true)
      document.removeEventListener('pointerdown', block, true)
      document.removeEventListener('click', pick, true)
    }
  }, [inspecting])
  return (
    <InspectContext.Provider
      value={{
        inspecting,
        toggle: () => {
          point(undefined)
          enable(!inspecting)
        },
      }}
    >
      <div className="inspect-scope" data-inspecting={inspecting}>
        {children}
        {inspecting && (
          <Glass role="status" className="inspect-hint" radius={36}>
            <Scan size={19} />
            <span>
              {focus
                ? (parts[focus]?.[0] ?? catalog.find((c) => c.id === focus)?.name)
                : 'Pick a highlighted component'}
            </span>
            <Button onClick={() => enable(false)}>Exit</Button>
          </Glass>
        )}
      </div>
      {selected && <SourceDialog selected={selected} close={() => select(undefined)} />}
    </InspectContext.Provider>
  )
}
