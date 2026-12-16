import { useCallback, useState } from 'react'
import {
  X,
  SlidersHorizontal,
  Layers,
  Minus,
  ChevronLeft,
  ChevronRight,
  Heart,
  Star,
  Home,
  Search,
  User,
  Sun,
  Bookmark,
  Music,
  Camera,
  Map,
  Volume2,
  Check,
  Plus,
} from 'lucide-react'
import {
  NavigationBar,
  Toolbar,
  ListRow,
  SearchField,
  Stepper,
  ActionSheet,
  Button,
  IconButton,
  Switch,
  Slider,
  SegmentedControl,
  Glass,
  GlassScene,
  Card,
  Toast,
  Sheet,
  Dialog,
  TextField,
  Progress,
  Badge,
  Dock,
  TabBar,
  type Optics,
} from '@prism-glass/react'
import { backgrounds, type Background, type Id, type Entry } from './catalog'
import { href } from './router'
import { ArrowUpRight } from 'lucide-react'
export const showcase = {
  refraction: 0.88,
  specular: 0.92,
  blur: 3.5,
  depth: 0.74,
  dispersion: 0.16,
  magnification: 0.13,
  adaptive: true,
}
function Control({ id }: { id: Id }) {
  const [active, toggle] = useState(false),
    [amount, adjust] = useState(65),
    [value, select] = useState('Week'),
    [text, type] = useState('')
  const [guests, setGuests] = useState(2)
  const [page, go] = useState('Home')
  const hide = useCallback(() => toggle(false), [])
  const nav = [
    { value: 'Home', label: 'Home', icon: <Home /> },
    { value: 'Search', label: 'Search', icon: <Search /> },
    { value: 'Profile', label: 'Profile', icon: <User /> },
  ]
  switch (id) {
    case 'navigation-bar':
      return (
        <NavigationBar
          title={active ? 'Kyoto' : 'Lake Tahoe'}
          leading={
            <IconButton aria-label="Previous place" onClick={() => toggle(!active)}>
              <ChevronLeft />
            </IconButton>
          }
          trailing={
            <IconButton aria-label="Next place" onClick={() => toggle(!active)}>
              <ChevronRight />
            </IconButton>
          }
        />
      )
    case 'toolbar':
      return (
        <Toolbar label="Photo tools" expanded={!active}>
          <IconButton aria-label="Zoom out" disabled={amount <= 25} onClick={() => adjust(amount - 10)}>
            <Minus size={20} />
          </IconButton>
          <Button variant="plain" aria-label="Reset zoom" onClick={() => adjust(65)}>
            {amount}%
          </Button>
          <IconButton aria-label="Zoom in" disabled={amount >= 125} onClick={() => adjust(amount + 10)}>
            <Plus size={20} />
          </IconButton>
          <IconButton
            aria-label={active ? 'Show photo tools' : 'Hide photo tools'}
            aria-expanded={!active}
            onClick={() => toggle(!active)}
          >
            {active ? <SlidersHorizontal size={19} /> : <X size={19} />}
          </IconButton>
        </Toolbar>
      )
    case 'stepper':
      return (
        <div className="step-example">
          <output aria-live="polite">
            {guests} {guests === 1 ? 'guest' : 'guests'}
          </output>
          <Stepper label="guests" value={guests} onChange={setGuests} min={1} max={8} />
        </div>
      )
    case 'search-field':
      return (
        <SearchField label="Search photos" placeholder="Search photos" value={text} onChange={type} />
      )
    case 'list-row':
      return (
        <Card className="place-example">
          <ListRow
            title="Favorites"
            subtitle={active ? '12 photos' : 'Private album'}
            leading={<Heart fill={active ? 'white' : 'none'} />}
            onClick={() => toggle(!active)}
          />
        </Card>
      )
    case 'action-sheet':
      return (
        <>
          <Button variant="prominent" onClick={() => toggle(true)}>
            {text || 'Photo actions'}
          </Button>
          <ActionSheet
            open={active}
            onClose={hide}
            label="Photo actions"
            actions={[
              { label: 'Favorite', onPress: () => type('Favorited') },
              { label: 'Remove favorite', destructive: true, disabled: !text, onPress: () => type('') },
            ]}
          />
        </>
      )
    case 'button':
      return (
        <Button
          className="like"
          aria-label="Favorite"
          aria-pressed={active}
          onClick={() => toggle(!active)}
        >
          <Heart size={21} fill={active ? 'white' : 'none'} />
          {active ? 'Favorited' : 'Favorite'}
        </Button>
      )
    case 'icon-button':
      return (
        <IconButton
          className="save"
          aria-label="Bookmark"
          aria-pressed={active}
          onClick={() => toggle(!active)}
        >
          <Bookmark fill={active ? 'white' : 'none'} />
        </IconButton>
      )
    case 'segmented-control':
      return (
        <SegmentedControl
          label="Period"
          value={value}
          onChange={select}
          items={['Day', 'Week', 'Month'].map((value) => ({ value, label: value }))}
        />
      )
    case 'switch':
      return <Switch label="Notifications" checked={!active} onChange={(next) => toggle(!next)} />
    case 'slider':
      return (
        <Glass radius={48} className="volume">
          <Volume2 />
          <Slider label="Volume" value={amount} onChange={adjust} />
          <span>{amount}</span>
        </Glass>
      )
    case 'card':
      return (
        <Card className="forecast" material={active ? 'clear' : 'regular'}>
          <Sun size={33} />
          <div>
            <strong>22°</strong>
            <span>Lake Tahoe</span>
          </div>
          <IconButton aria-label="Clear glass" aria-pressed={active} onClick={() => toggle(!active)}>
            <Layers size={19} />
          </IconButton>
        </Card>
      )
    case 'dock':
      return (
        <Dock
          className="shortcuts"
          label="Shortcuts"
          value={page}
          onChange={go}
          items={[
            ...nav.slice(0, 1),
            { value: 'Music', label: 'Music', icon: <Music /> },
            { value: 'Camera', label: 'Camera', icon: <Camera /> },
            { value: 'Map', label: 'Map', icon: <Map /> },
          ]}
        />
      )
    case 'tab-bar':
      return <TabBar label="Destinations" value={page} onChange={go} items={nav} />
    case 'text-field':
      return (
        <Glass radius={35} className="entry">
          <Search />
          <TextField
            placeholder="Search places"
            aria-label="Search places"
            value={text}
            onChange={(e) => type(e.target.value)}
          />
        </Glass>
      )
    case 'sheet':
    case 'dialog': {
      const Panel = id === 'sheet' ? Sheet : Dialog
      return (
        <>
          <Button onClick={() => toggle(true)}>Open {id}</Button>
          <Panel open={active} label="Quick preview" onClose={hide}>
            <h2>Quick preview</h2>
            <p>Press Escape or use the close button to dismiss this {id}.</p>
            <Button onClick={hide}>Done</Button>
          </Panel>
        </>
      )
    }
    case 'toast':
      return active ? (
        <Toast onDismiss={hide}>
          <Check size={19} /> Saved to library
        </Toast>
      ) : (
        <Button onClick={() => toggle(true)}>Show toast</Button>
      )
    case 'badge':
      return (
        <Glass radius={26} className="sample-badge">
          <Star size={20} /> Favorites <Badge>12</Badge>
        </Glass>
      )
    case 'progress':
      return (
        <Glass className="volume">
          <Progress label="Upload" value={amount / 100} />
          <span>{amount}%</span>
          <IconButton
            aria-label="Advance upload"
            onClick={() => adjust(amount >= 100 ? 0 : Math.min(100, amount + 10))}
          >
            <Plus size={18} />
          </IconButton>
        </Glass>
      )
    case 'glass':
    case 'glass-scene':
      return <Glass className="test-lens" radius={45} />
  }
}
export function Preview({
  item,
  bg = item.bg,
  settings = showcase,
}: {
  item: Entry
  bg?: Background
  settings?: Optics
}) {
  return (
    <GlassScene className={'preview-scene ex-' + item.id} local src={backgrounds[bg]} optics={settings}>
      <Control id={item.id} />
    </GlassScene>
  )
}
export function Tile({ item }: { item: Entry }) {
  return (
    <article className="example-tile">
      <div data-prism={item.id}>
        <Preview item={item} />
      </div>
      <a href={href('/docs/' + item.id)}>
        {item.name}
        <ArrowUpRight size={18} />
      </a>
    </article>
  )
}
