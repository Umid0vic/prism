import { useState } from 'react'
import { StyleSheet, Text, View, useColorScheme } from 'react-native'
import { Heart, Bookmark, Star, X, Calendar, Image, Type } from 'lucide-react-native'
import {
  ActionSheet,
  ButtonGroup,
  IconButton,
  Alert,
  Button,
  Dialog,
  ListRow,
  Menu,
  Popover,
  Sheet,
  Switch,
  TextField,
  useOverlay,
} from '@prism-glass/native'
import { s } from './styles'

export function Panels() {
  const menu = useOverlay('menu'),
    actions = useOverlay(),
    alert = useOverlay(),
    details = useOverlay(),
    sheet = useOverlay(),
    dialog = useOverlay()
  const [marked, mark] = useState<string[]>([])
  const [zoom, setZoom] = useState(100)
  const [sort, select] = useState('Date')
  const [favorite, save] = useState(false)
  const [removed, remove] = useState(false)
  const [title, rename] = useState('Lake Tahoe')
  const [draft, change] = useState({ title, favorite })
  const light = useColorScheme() === 'light'
  const ink = { color: light ? '#111' : 'white', fontSize: 17 }
  const row = {
    minHeight: 54,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: light ? '#0003' : '#fff3',
    justifyContent: 'center' as const,
  }
  const editor = (
    <TextField
      accessibilityLabel="Photo title"
      placeholder="Photo title"
      value={title}
      onChangeText={rename}
      returnKeyType="done"
    />
  )
  const toggle = (
    <View style={s.row}>
      <Text style={s.label}>Favorite</Text>
      <Switch label="Favorite" value={favorite} onChange={save} />
    </View>
  )
  return (
    <View style={{ gap: 24, alignItems: 'center' }}>
      <ButtonGroup label="Photo tools" gap={10}>
        {(
          [
            ['heart', Heart, 60.67, 48],
            ['bookmark', Bookmark, 57.33, 50.67],
            ['star', Star, 62, 50.67],
            ['Clear marks', X, 57.33, 46],
          ] as const
        ).map(([name, Icon, width, height]) => {
          const selected = marked.includes(name)
          return (
            <IconButton
              key={name}
              accessibilityLabel={name}
              accessibilityState={{ selected }}
              style={{ width, height }}
              onPress={() =>
                mark(Icon === X ? [] : selected ? marked.filter((i) => i !== name) : [...marked, name])
              }
            >
              <Icon size={20} color="white" fill={selected ? 'white' : 'transparent'} />
            </IconButton>
          )
        })}
      </ButtonGroup>
      <ButtonGroup label="Photo zoom">
        <IconButton
          accessibilityLabel="Reduce zoom"
          disabled={zoom <= 25}
          onPress={() => setZoom(zoom - 25)}
        >
          −
        </IconButton>
        <Button accessibilityLabel="Actual size" onPress={() => setZoom(100)}>
          {zoom + '%'}
        </Button>
        <IconButton
          accessibilityLabel="Increase zoom"
          disabled={zoom >= 200}
          onPress={() => setZoom(zoom + 25)}
        >
          +
        </IconButton>
      </ButtonGroup>
      <Button {...menu.trigger}>{'Sort by ' + sort}</Button>
      <Button {...actions.trigger}>Photo actions</Button>
      {removed ? (
        <Button onPress={() => remove(false)}>Restore photo</Button>
      ) : (
        <Button {...alert.trigger}>Remove photo</Button>
      )}
      <Button {...details.trigger}>Photo details</Button>
      <Button {...sheet.trigger}>Open sheet</Button>
      <Button
        {...dialog.trigger}
        onPress={() => {
          change({ title, favorite })
          dialog.trigger.onPress()
        }}
      >
        Open dialog
      </Button>
      <Menu
        {...menu.panel}
        label="Sort photos"
        actions={['Date', 'Name', 'Size'].map((label, i) => {
          const Icon = [Calendar, Type, Image][i]!
          return {
            label,
            checked: sort === label,
            icon: <Icon size={19} color="white" />,
            onPress: () => select(label),
          }
        })}
      />
      <ActionSheet
        {...actions.panel}
        label="Photo actions"
        actions={[
          { label: 'Favorite', onPress: () => save(true) },
          {
            label: 'Remove favorite',
            destructive: true,
            disabled: !favorite,
            onPress: () => save(false),
          },
        ]}
      />
      <Alert
        {...alert.panel}
        label="Remove photo?"
        message="The original stays in your library."
        actions={[{ label: 'Remove', destructive: true, onPress: () => remove(true) }]}
      />
      <Popover {...details.panel} label={title || 'Photo details'}>
        <Text style={s.label}>June 12, 2026 · 4.2 MB</Text>
        {toggle}
      </Popover>
      <Sheet {...sheet.panel} expandable onConfirm={sheet.close} label="Photo details">
        <View style={{ backgroundColor: '#ffffff10', borderRadius: 22, overflow: 'hidden' }}>
          {editor}
          <View style={{ paddingHorizontal: 17, paddingVertical: 10 }}>{toggle}</View>
          {Array.from({ length: 24 }, (_, i) => (
            <ListRow
              key={i}
              title={'Photo ' + (i + 1)}
              onPress={() => {
                rename('Photo ' + (i + 1))
                sheet.close()
              }}
            />
          ))}
        </View>
      </Sheet>
      <Dialog
        {...dialog.panel}
        form
        label="Photo details"
        onConfirm={() => {
          rename(draft.title)
          save(draft.favorite)
          dialog.close()
        }}
      >
        <View
          style={{
            backgroundColor: light ? 'white' : '#2c2c2e',
            paddingHorizontal: 16,
            borderRadius: 24,
          }}
        >
          <TextField
            accessibilityLabel="Photo title"
            placeholder="Photo title"
            value={draft.title}
            style={{ ...ink, backgroundColor: 'transparent', paddingHorizontal: 0, minHeight: 54 }}
            onChangeText={(title) => change({ ...draft, title })}
            returnKeyType="done"
          />
          <View style={[row, s.row]}>
            <Text style={ink}>Favorite</Text>
            <View>
              <Switch
                label="Favorite"
                value={draft.favorite}
                onChange={(favorite) => change({ ...draft, favorite })}
              />
            </View>
          </View>
          {Array.from({ length: 24 }, (_, i) => (
            <View key={i} style={row}>
              <Text style={ink}>{'Photo ' + (i + 1)}</Text>
            </View>
          ))}
        </View>
      </Dialog>
    </View>
  )
}
