import { useCallback, useState } from 'react'
import {
  Calendar,
  Image,
  Type,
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
  MountainSnow,
  Waves,
  Map,
  Volume2,
  Check,
  Plus,
} from 'lucide-react'
import {
  ButtonGroup,
  GlassGroup,
  NavigationBar,
  Toolbar,
  ListRow,
  SearchField,
  Stepper,
  Menu,
  Alert,
  Popover,
  useOverlay,
  ActionSheet,
  Button,
  IconButton,
  Switch,
  Checkbox,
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
function PhotoDialog() {
  const quick = useOverlay()
  const overlay = useOverlay()
  const [photo, save] = useState({ title: 'Lake Tahoe', favorite: false })
  const [draft, change] = useState(photo)
  return (
    <>
      <div style={{ display: 'grid', gap: 12 }}>
        <Button {...quick.trigger}>Quick view</Button>
        <Button
          {...overlay.trigger}
          onClick={() => {
            change(photo)
            overlay.trigger.onClick()
          }}
        >
          Open dialog
        </Button>
      </div>
      <Dialog {...quick.panel} label="Quick view">
        <div className="photo-summary">
          <h2>
            {photo.title || 'Untitled'}
            {photo.favorite && <Heart size={20} fill="currentColor" aria-label="Favorite" />}
          </h2>
          <img src={backgrounds.dusk} alt="Sunset over the lake" />
          <div>
            <p>June 12, 2026 · 4.2 MB</p>
            <Button variant="prominent" onClick={quick.close}>
              Done
            </Button>
          </div>
        </div>
      </Dialog>
      <Dialog
        form
        {...overlay.panel}
        label="Photo details"
        onConfirm={() => {
          save(draft)
          overlay.close()
        }}
      >
        <div className="photo-details">
          <TextField
            aria-label="Photo title"
            placeholder="Photo title"
            value={draft.title}
            onChange={(e) => change({ ...draft, title: e.target.value })}
          />
          <div>
            Favorite
            <Switch
              label="Favorite"
              checked={draft.favorite}
              onChange={(favorite) => change({ ...draft, favorite })}
            />
          </div>
          {Array.from({ length: 24 }, (_, i) => (
            <div key={i}>Photo {i + 1}</div>
          ))}
        </div>
      </Dialog>
    </>
  )
}

function Albums() {
  const [favorites, setFavorites] = useState(['Tahoe'])
  const albums = [
    { name: 'Tahoe', photos: 24, Icon: MountainSnow },
    { name: 'Big Sur', photos: 16, Icon: Waves },
  ]
  return (
    <GlassGroup label="Photo albums" gap={8}>
      {albums.map(({ name, photos, Icon }) => {
        const saved = favorites.includes(name)
        return (
          <Card
            key={name}
            aria-label={'Favorite ' + name}
            aria-pressed={saved}
            radius={24}
            style={{ width: 132, height: 112 }}
            onPress={() =>
              setFavorites(saved ? favorites.filter((item) => item !== name) : [...favorites, name])
            }
          >
            <div className="album">
              <div aria-hidden>
                <Icon size={24} />
                <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
              </div>
              <strong>{name}</strong>
              {photos} photos
            </div>
          </Card>
        )
      })}
    </GlassGroup>
  )
}

function Control({ id }: { id: Id }) {
  const overlay = useOverlay(id === 'menu' ? 'menu' : undefined)
  const [active, toggle] = useState(false),
    [amount, adjust] = useState(65),
    [value, select] = useState('Week'),
    [text, type] = useState(id === 'sheet' ? 'Lake Tahoe' : '')
  const [liked, like] = useState(false)
  const [zoom, setZoom] = useState(100)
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
    case 'menu':
      return (
        <>
          <Button {...overlay.trigger}>Sort by {text || 'Date'}</Button>
          <Menu
            {...overlay.panel}
            label="Sort photos"
            actions={['Date', 'Name', 'Size'].map((label, i) => ({
              label,
              icon: [<Calendar size={19} />, <Type size={19} />, <Image size={19} />][i],
              checked: label === (text || 'Date'),
              onPress: () => type(label),
            }))}
          />
        </>
      )
    case 'popover':
      return (
        <>
          <Button {...overlay.trigger}>Photo details</Button>
          <Popover {...overlay.panel} label="Photo details">
            <strong>Lake Tahoe</strong>
            <p>June 12, 2026 · 4.2 MB</p>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              Favorite
              <Switch label="Favorite" checked={active} onChange={toggle} />
            </div>
          </Popover>
        </>
      )
    case 'alert':
      return (
        <>
          {active ? (
            <Button onClick={hide}>Restore photo</Button>
          ) : (
            <Button {...overlay.trigger}>Remove photo</Button>
          )}
          <Alert
            {...overlay.panel}
            label="Remove photo?"
            message="The original stays in your library."
            actions={[{ label: 'Remove', destructive: true, onPress: () => toggle(true) }]}
          />
        </>
      )
    case 'action-sheet':
      return (
        <>
          <Button variant="prominent" {...overlay.trigger}>
            {text || 'Photo actions'}
          </Button>
          <ActionSheet
            {...overlay.panel}
            label="Photo actions"
            actions={[
              { label: 'Favorite', onPress: () => type('Favorited') },
              { label: 'Remove favorite', destructive: true, disabled: !text, onPress: () => type('') },
            ]}
          />
        </>
      )
    case 'glass-group':
      return <Albums />
    case 'button-group':
      return (
        <ButtonGroup label="Photo zoom">
          <IconButton aria-label="Reduce zoom" disabled={zoom <= 25} onClick={() => setZoom(zoom - 25)}>
            <Minus size={20} />
          </IconButton>
          <Button
            aria-label="Actual size"
            onClick={() => setZoom(100)}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {zoom}%
          </Button>
          <IconButton
            aria-label="Increase zoom"
            disabled={zoom >= 200}
            onClick={() => setZoom(zoom + 25)}
          >
            <Plus size={20} />
          </IconButton>
        </ButtonGroup>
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
        <ButtonGroup label="Photo tools" gap={10}>
          <IconButton
            aria-label="Like photo"
            aria-pressed={liked}
            onClick={() => like(!liked)}
            style={{ width: 60.67, height: 48 }}
          >
            <Heart size={20} fill={liked ? 'white' : 'none'} />
          </IconButton>
          <IconButton
            style={{ width: 57.33, height: 50.67 }}
            aria-label="Bookmark"
            aria-pressed={active}
            onClick={() => toggle(!active)}
          >
            <Bookmark size={20} fill={active ? 'white' : 'none'} />
          </IconButton>
        </ButtonGroup>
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
    case 'checkbox':
      return <Checkbox label="Keep offline" checked={active} onChange={toggle} />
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
        <Card
          className="forecast"
          aria-label="Clear glass"
          aria-pressed={active}
          onClick={() => toggle(!active)}
          material={active ? 'clear' : 'regular'}
        >
          <Sun size={33} />
          <div>
            <strong>22°</strong>
            <span>Lake Tahoe</span>
          </div>
          <Layers aria-hidden size={21} />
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
      return (
        <>
          <Button {...overlay.trigger}>Open sheet</Button>
          <Sheet {...overlay.panel} label="Photo details" expandable onConfirm={overlay.close}>
            <div className="photo-details">
              <TextField
                aria-label="Photo title"
                placeholder="Photo title"
                value={text}
                onChange={(e) => type(e.target.value)}
              />
              <div>
                Favorite
                <Switch label="Favorite" checked={liked} onChange={like} />
              </div>
              {Array.from({ length: 24 }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    type('Photo ' + (i + 1))
                    overlay.close()
                  }}
                >
                  Photo {i + 1}
                </button>
              ))}
            </div>
          </Sheet>
        </>
      )
    case 'dialog':
      return <PhotoDialog />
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
