import type { Optics } from '@prism-glass/core'
import type { Background, Id } from './catalog'
export type Platform = 'React' | 'React Native'

// Short, complete examples that only depend on the target framework and Prism.
export function assetName(bg: Background) {
  return bg + (['alps', 'petal', 'surf', 'cloud'].includes(bg) ? '.webp' : '.png')
}
export function example(id: Id, platform: Platform, bg: Background, settings: Optics) {
  const native = platform === 'React Native'
  const name = id
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
  const deps = new Set(['GlassScene', name])
  const press = native ? 'onPress' : 'onClick'
  const label = native ? 'accessibilityLabel' : 'aria-label'
  let state = '',
    body = '',
    text = false
  function wrap(content: string) {
    if (!native) return content
    text = true
    return `<Text style={{ color: 'white' }}>${content}</Text>`
  }
  function panel(content: string) {
    deps.add('Glass')
    return `<Glass style={{ padding: 20, width: 260 }}>\n        ${content}\n      </Glass>`
  }
  switch (id) {
    case 'navigation-bar':
      deps.add('IconButton')
      state = "const [place, setPlace] = useState('Kyoto')"
      body = `<NavigationBar title={place}
        leading={<IconButton ${label}="First place" ${press}={() => setPlace('Kyoto')}>‹</IconButton>}
        trailing={<IconButton ${label}="Last place" ${press}={() => setPlace('Tokyo')}>›</IconButton>} />`
      break
    case 'toolbar':
      deps.add('IconButton')
      deps.add('Button')
      state = 'const [zoom, setZoom] = useState(100)\n  const [expanded, setExpanded] = useState(true)'
      body = `<Toolbar label="Zoom" expanded={expanded}>
        <IconButton ${label}="Zoom out" disabled={zoom <= 25}
          ${press}={() => setZoom(zoom - 25)}>−</IconButton>
        <Button variant="plain" ${press}={() => setZoom(100)}>{zoom + '%'}</Button>
        <IconButton ${label}="Zoom in" disabled={zoom >= 200}
          ${press}={() => setZoom(zoom + 25)}>+</IconButton>
        <IconButton ${label}={expanded ? "Hide tools" : "Show tools"}
          ${native ? 'accessibilityState={{ expanded }}' : 'aria-expanded={expanded}'}
          ${press}={() => setExpanded(!expanded)}>{expanded ? "×" : "…"}</IconButton>
      </Toolbar>`
      break
    case 'stepper':
      state = 'const [count, setCount] = useState(2)'
      body = panel(`${wrap("{'Guests · ' + count}")}
        <Stepper label="guests" min={1} max={8} value={count} onChange={setCount} />`)
      break
    case 'search-field':
      state = "const [query, setQuery] = useState('')"
      body = panel('<SearchField label="Search photos" value={query} onChange={setQuery} />')
      break
    case 'list-row':
      deps.add('Card')
      deps.add('Switch')
      state = 'const [sound, setSound] = useState(true)'
      body = `<Card style={{ width: 270 }}>
        <ListRow title="Sound" trailing={
          <Switch label="Sound" ${native ? 'value' : 'checked'}={sound} onChange={setSound} />
        } />
      </Card>`
      break
    case 'menu':
      state = "const [sort, setSort] = useState('Date')"
      body = `<Button {...overlay.trigger}>{'Sort by ' + sort}</Button>
      <Menu {...overlay.panel} label="Sort photos"
        actions={['Date', 'Name', 'Size'].map(label => ({
          label, checked: label === sort, onPress: () => setSort(label),
        }))} />`
      break
    case 'popover':
      deps.add('Switch')
      state = 'const [saved, setSaved] = useState(false)'
      body = `<Button {...overlay.trigger}>Photo details</Button>
      <Popover {...overlay.panel} label="Photo details">
        ${wrap('Lake Tahoe · 4.2 MB')}
        <Switch label="Favorite" ${native ? 'value' : 'checked'}={saved} onChange={setSaved} />
      </Popover>`
      break
    case 'alert':
      state = 'const [removed, setRemoved] = useState(false)'
      body = `{removed ? <Button ${press}={() => setRemoved(false)}>Restore photo</Button> :
        <Button {...overlay.trigger}>Remove photo</Button>}
      <Alert {...overlay.panel} label="Remove photo?" message="The original stays in your library."
        actions={[{ label: 'Remove', destructive: true, onPress: () => setRemoved(true) }]} />`
      break
    case 'action-sheet':
      state = 'const [saved, setSaved] = useState(false)'
      body = `<Button {...overlay.trigger}>{saved ? 'Saved' : 'Photo actions'}</Button>
      <ActionSheet label="Photo actions" {...overlay.panel}
        actions={[
          { label: 'Save', onPress: () => setSaved(true) },
          { label: 'Remove', destructive: true, disabled: !saved, onPress: () => setSaved(false) },
        ]} />`
      break
    case 'glass':
    case 'glass-scene':
      deps.add('Glass')
      body = '<Glass radius={45} style={{ width: 170, height: 140 }} />'
      break
    case 'button-group':
      deps.add('IconButton')
      deps.add('Button')
      state = 'const [zoom, setZoom] = useState(100)'
      body = `<ButtonGroup label="Photo zoom">
        <IconButton ${label}="Reduce zoom" disabled={zoom <= 25}
          ${press}={() => setZoom(zoom - 25)}>−</IconButton>
        <Button ${label}="Actual size" ${press}={() => setZoom(100)}>{zoom + '%'}</Button>
        <IconButton ${label}="Increase zoom" disabled={zoom >= 200}
          ${press}={() => setZoom(zoom + 25)}>+</IconButton>
      </ButtonGroup>`
      break
    case 'icon-button': {
      deps.add('ButtonGroup')
      const pressed = (key: string) =>
        native ? `accessibilityState={{ selected: ${key} }}` : `aria-pressed={${key}}`
      state = 'const [liked, like] = useState(false)\n  const [saved, save] = useState(false)'
      body = `<ButtonGroup label="Photo tools" gap={10}>
        <IconButton ${label}="Like photo" ${pressed('liked')}
          style={{width: 61, height: 48}} ${press}={() => like(!liked)}>{liked ? '♥' : '♡'}</IconButton>
        <IconButton ${label}="Bookmark" ${pressed('saved')}
          style={{width: 57, height: 51}} ${press}={() => save(!saved)}>{saved ? '★' : '☆'}</IconButton>
      </ButtonGroup>`
      break
    }
    case 'button': {
      state = 'const [saved, setSaved] = useState(false)'
      const aria = native ? 'accessibilityState={{ selected: saved }}' : 'aria-pressed={saved}'
      body = `<${name} ${label}="Favorite" ${aria}
        ${press}={() => setSaved(!saved)}>
        {saved ? 'Favorited' : 'Favorite'}
      </${name}>`
      break
    }
    case 'checkbox':
      state = 'const [offline, setOffline] = useState(false)'
      body = '<Checkbox label="Keep offline" checked={offline} onChange={setOffline} />'
      break
    case 'switch':
      state = 'const [enabled, setEnabled] = useState(true)'
      body = `<Switch label="Notifications" ${native ? 'value' : 'checked'}={enabled} onChange={setEnabled} />`
      break
    case 'progress':
    case 'slider':
      state = id === 'slider' ? 'const [volume, setVolume] = useState(65)' : ''
      body = panel(
        id === 'slider'
          ? '<Slider label="Volume" value={volume} onChange={setVolume} />'
          : '<Progress label="Upload" value={0.65} />',
      )
      break
    case 'glass-group': {
      deps.add('Card')
      text = native
      const line = native ? 'Text' : 'span'
      const pressed = native ? 'accessibilityState={{ selected: saved }}' : 'aria-pressed={saved}'
      state = `const [favorites, setFavorites] = useState(['Tahoe'])
  const albums = ['Tahoe', 'Big Sur']`
      body = `<GlassGroup label="Photo albums" gap={8}>
        {albums.map(name => {
          const saved = favorites.includes(name)
          return (
            <Card key={name} ${label}={'Favorite ' + name} ${pressed}
              onPress={() => setFavorites(saved
                ? favorites.filter(item => item !== name)
                : [...favorites, name])}
              radius={24} style={{ width: 132, height: 112, padding: 16,
                display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <${line} style={{ color: 'white', fontSize: 24 }}>{saved ? '♥' : '♡'}</${line}>
              <${line} style={{ color: 'white', fontSize: 18 }}>{name}</${line}>
            </Card>
          )
        })}
      </GlassGroup>`
      break
    }
    case 'card':
      state = 'const [clear, setClear] = useState(false)'
      body = `<Card ${label}="Clear glass" onPress={() => setClear(!clear)}
        material={clear ? 'clear' : 'regular'} radius={24} style={{ padding: 24 }}>
        ${wrap('22° · Lake Tahoe')}
      </Card>`
      break
    case 'text-field':
      state = "const [query, setQuery] = useState('')"
      body = panel(`<TextField ${label}="Search places" value={query}
          placeholder="Search places"
          ${native ? 'onChangeText={setQuery}' : 'onChange={e => setQuery(e.target.value)}'} />`)
      break
    case 'segmented-control':
    case 'dock':
    case 'tab-bar': {
      const labels =
        id === 'segmented-control'
          ? ['Day', 'Week', 'Month']
          : id === 'dock'
            ? ['Home', 'Music', 'Map']
            : ['Home', 'Search', 'Profile']
      state = `const [page, setPage] = useState('${labels[id === 'segmented-control' ? 1 : 0]}')
  const items = ['${labels.join("', '")}']
    .map(value => ({ value, label: value }))`
      body = `<${name} label="${id === 'segmented-control' ? 'Period' : 'Pages'}" items={items}
        value={page} onChange={setPage} />`
      break
    }
    case 'sheet':
      deps.add('ListRow')
      body = `<Button {...overlay.trigger}>Open sheet</Button>
      <Sheet label="Photo details" {...overlay.panel} expandable onConfirm={overlay.close}>
        {Array.from({ length: 24 }, (_, i) =>
          <ListRow key={i} title={'Photo ' + (i + 1)} />)}
      </Sheet>`
      break
    case 'dialog':
      deps.add('TextField')
      state = "const [title, rename] = useState('Lake Tahoe')"
      body = `<Button {...overlay.trigger}>Open dialog</Button>
      <Dialog form label="Photo details" {...overlay.panel} onConfirm={overlay.close}>
        <TextField ${label}="Photo title" value={title}
          ${native ? 'onChangeText={rename}' : 'onChange={e => rename(e.target.value)}'} />
      </Dialog>`
      break
    case 'toast':
      deps.add('Button')
      state = 'const [open, setOpen] = useState(false)'
      body = `{open ? (
        <Toast onDismiss={() => setOpen(false)}>Saved to library</Toast>
      ) : (
        <Button ${press}={() => setOpen(true)}>Show toast</Button>
      )}`
      break
    case 'badge':
      body = panel('<Badge>12</Badge>')
      break
  }
  let hook = ''
  if (body.includes('overlay.trigger')) {
    deps.add('Button')
    deps.add('useOverlay')
    hook = `const overlay = useOverlay(${id === 'menu' ? "'menu'" : ''})\n  `
  }
  const config = JSON.stringify(settings, null, 2).replaceAll(/"(\w+)":/g, '$1:')
  return `${state ? "import { useState } from 'react'\n" : ''}${text ? "import { Text } from 'react-native'\n" : ''}import { ${[...deps].join(', ')} } from '@prism-glass/${native ? 'native' : 'react'}'
${native ? '' : "import '@prism-glass/react/glass.css'\n"}
const optics = ${config}

export default function Example() {
  ${hook}${state ? state + '\n  ' : ''}return (
    <GlassScene ${native ? `source={require('./${assetName(bg)}')}` : `local src="/${assetName(bg)}"`} optics={optics}
      style={{ ${native ? "flex: 1, alignItems: 'center', justifyContent: 'center'" : "height: 320, display: 'grid', placeItems: 'center'"} }}>
      ${body}
    </GlassScene>
  )
}`
}
