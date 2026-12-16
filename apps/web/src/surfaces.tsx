import { type ReactNode } from 'react'
import {
  Check,
  CodeXml,
  Eye,
  Moon,
  Monitor,
  Search,
  SlidersHorizontal,
  Smartphone,
  Sun,
  X,
} from 'lucide-react'
import { Button, Glass, IconButton, SegmentedControl, useNavigationLens } from '@prism-glass/react'
import { backgrounds, catalog } from './catalog'
import { href } from './router'
import type { Platform } from './example'

export const landscapes = ['alps', 'surf', 'cloud', 'dusk'] as const
export type Landscape = (typeof landscapes)[number]

// Keep anchors as native links for opening in another tab, history and assistive tech.
export function GlassLink({
  to,
  className = '',
  children,
}: {
  to: string
  className?: string
  children: ReactNode
}) {
  return (
    <a className={'glass-link ' + className} data-prism="GlassLink" href={href(to)}>
      <Glass radius={40}>{children}</Glass>
    </a>
  )
}

export function SearchTrigger({ open }: { open: () => void }) {
  return (
    <Button
      className="find"
      data-prism="SearchTrigger"
      aria-label="Search docs"
      aria-keyshortcuts="Control+k Meta+k"
      onClick={open}
    >
      <Search size={18} />
      <span>Search</span>
      <kbd>⌘ K</kbd>
    </Button>
  )
}

export function ThemeButton({ dark, toggle }: { dark: boolean; toggle: () => void }) {
  return (
    <IconButton
      className="theme"
      data-prism="ThemeButton"
      aria-label={dark ? 'Use light theme' : 'Use dark theme'}
      onClick={toggle}
    >
      {dark ? <Sun size={20} /> : <Moon size={19} />}
    </IconButton>
  )
}

export function ScenePicker({
  scene,
  choose,
  tuning,
  toggle,
}: {
  scene: Landscape
  choose: (value: Landscape) => void
  tuning: boolean
  toggle: () => void
}) {
  return (
    <Glass
      radius={42}
      className="scene-picker"
      role="group"
      aria-label="Site background"
      data-prism="ScenePicker"
    >
      {landscapes.map((name) => (
        <IconButton
          key={name}
          aria-label={'Use ' + name + ' background'}
          title={name[0]!.toUpperCase() + name.slice(1)}
          aria-pressed={scene === name}
          style={{ backgroundImage: 'url(' + backgrounds[name] + ')' }}
          onClick={() => choose(name)}
        >
          {scene === name && <Check size={16} />}
        </IconButton>
      ))}
      <IconButton
        className="adjust"
        aria-expanded={tuning}
        aria-label="Tune glass"
        title="Tune site glass"
        onClick={toggle}
      >
        {tuning ? <X size={18} /> : <SlidersHorizontal size={18} />}
      </IconButton>
    </Glass>
  )
}

export function CategoryFilter({ value, choose }: { value: string; choose: (s: string) => void }) {
  const categories = ['All', ...new Set(catalog.map((item) => item.category))]
  return (
    <div className="category-scroll" data-prism="CategoryFilter">
      <SegmentedControl
        className="category-picker"
        items={categories.map((name) => ({ value: name, label: name }))}
        label="Filter components"
        value={value}
        onChange={choose}
      />
    </div>
  )
}

export function PlatformTabs({ platform, set }: { platform: Platform; set: (p: Platform) => void }) {
  return (
    <div data-prism="PlatformTabs">
      <SegmentedControl
        className="platform"
        label="Example platform"
        value={platform}
        onChange={set}
        items={[
          { value: 'React', label: 'React', icon: <Monitor size={15} /> },
          { value: 'React Native', label: 'React Native', icon: <Smartphone size={15} /> },
        ]}
      />
    </div>
  )
}

export function PreviewTabs({
  mode,
  view,
}: {
  mode: 'Live' | 'Code'
  view: (m: 'Live' | 'Code') => void
}) {
  return (
    <div data-prism="PreviewTabs">
      <SegmentedControl
        className="preview-tabs"
        label="Example view"
        value={mode}
        onChange={view}
        items={[
          { value: 'Live', label: 'Live', icon: <Eye size={16} /> },
          { value: 'Code', label: 'Code', icon: <CodeXml size={16} /> },
        ]}
      />
    </div>
  )
}

export function NavigationRail({ children }: { children: ReactNode }) {
  const indicator = useNavigationLens()
  return (
    <nav data-prism="NavigationRail" aria-label="Main">
      <Glass aria-hidden radius={60} className="rail-base" />
      <Glass aria-hidden radius={60} ref={indicator} className="rail-lens" />
      {children}
    </nav>
  )
}
