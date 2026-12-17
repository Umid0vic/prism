import { useState } from 'react'
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native'
import {
  Heart,
  Bookmark,
  Star,
  X,
  Calendar,
  Image,
  Type,
  MountainSnow,
  Waves,
} from 'lucide-react-native'
import {
  ActionSheet,
  ButtonGroup,
  Card,
  GlassGroup,
  IconButton,
  Alert,
  Button,
  Dialog,
  Menu,
  Popover,
  Sheet,
  Switch,
  TextField,
  useOverlay,
} from '@prism-glass/native'
import { s } from './styles'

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
            accessibilityLabel={'Favorite ' + name}
            accessibilityState={{ selected: saved }}
            radius={24}
            style={{ width: 132, height: 112, padding: 16, justifyContent: 'space-between' }}
            onPress={() =>
              setFavorites(saved ? favorites.filter((item) => item !== name) : [...favorites, name])
            }
          >
            <View style={s.row}>
              <Icon size={24} color="white" />
              <Heart size={18} color="white" fill={saved ? 'white' : 'transparent'} />
            </View>
            <View>
              <Text style={[s.heading, { fontSize: 18 }]}>{name}</Text>
              <Text style={[s.label, { fontSize: 13 }]}>{photos} photos</Text>
            </View>
          </Card>
        )
      })}
    </GlassGroup>
  )
}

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
      <Albums />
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
        <PhotoRows
          {...{ title, favorite, rename, save }}
          pick={(value) => {
            rename(value)
            sheet.close()
          }}
        />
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
        <PhotoRows
          {...draft}
          rename={(title) => change({ ...draft, title })}
          save={(favorite) => change({ ...draft, favorite })}
        />
      </Dialog>
    </View>
  )
}

function PhotoRows({
  title,
  favorite,
  rename,
  save,
  pick,
}: {
  title: string
  favorite: boolean
  rename: (value: string) => void
  save: (value: boolean) => void
  pick?: (value: string) => void
}) {
  const light = useColorScheme() === 'light'
  const ink = { color: light ? '#111' : 'white', fontSize: 17 }
  const row = {
    minHeight: pick ? 52 : 54,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: light ? '#0003' : '#fff3',
    justifyContent: 'center' as const,
  }
  return (
    <View
      style={{
        backgroundColor: pick ? (light ? '#ffffff33' : '#ffffff12') : light ? 'white' : '#2c2c2e',
        paddingHorizontal: 16,
        borderRadius: 24,
      }}
    >
      <TextField
        accessibilityLabel="Photo title"
        placeholder="Photo title"
        value={title}
        style={{
          ...ink,
          backgroundColor: 'transparent',
          paddingHorizontal: 0,
          minHeight: pick ? 52 : 54,
        }}
        onChangeText={rename}
        returnKeyType="done"
      />
      <View style={[row, s.row]}>
        <Text style={ink}>Favorite</Text>
        <View>
          <Switch label="Favorite" value={favorite} onChange={save} />
        </View>
      </View>
      {Array.from({ length: 24 }, (_, i) =>
        pick ? (
          <Pressable
            key={i}
            style={row}
            accessibilityRole="button"
            onPress={() => pick('Photo ' + (i + 1))}
          >
            <Text style={ink}>{'Photo ' + (i + 1)}</Text>
          </Pressable>
        ) : (
          <View key={i} style={row}>
            <Text style={ink}>{'Photo ' + (i + 1)}</Text>
          </View>
        ),
      )}
    </View>
  )
}
