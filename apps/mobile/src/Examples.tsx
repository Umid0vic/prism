import { useState } from 'react'
import { Text, View } from 'react-native'
import {
  X,
  SlidersHorizontal,
  Bell,
  Bookmark,
  Ellipsis,
  Heart,
  Layers,
  List,
  Star,
  Trash2,
} from 'lucide-react-native'
import {
  ActionSheet,
  Badge,
  Button,
  Card,
  Dialog,
  Dock,
  IconButton,
  ListRow,
  Progress,
  SearchField,
  SegmentedControl,
  Sheet,
  Slider,
  Stepper,
  Switch,
  Checkbox,
  TextField,
  Toolbar,
} from '@prism-glass/native'
import { s } from './styles'

type Notify = { notify: (message: string) => void }
const periods = ['Day', 'Week', 'Month'].map((value) => ({ value, label: value }))
export function Controls({ notify }: Notify) {
  const [name, setName] = useState('')
  const [period, choose] = useState('Day')
  const [count, setCount] = useState(1)
  const [urgent, prioritize] = useState(false)
  const [alert, toggle] = useState(true)
  const [volume, adjust] = useState(65)
  return (
    <Card radius={32} tintColor="#0d193c66" style={s.card}>
      <Text style={s.heading}>New reminder</Text>
      <TextField
        accessibilityLabel="Title"
        value={name}
        onChangeText={setName}
        placeholder="Reminder title"
        returnKeyType="done"
      />
      <View style={s.row}>
        <Text style={s.label}>Every {count}</Text>
        <Stepper label="interval" min={1} max={12} value={count} onChange={setCount} />
      </View>
      <SegmentedControl label="Repeat" items={periods} value={period} onChange={choose} />
      <View style={s.row}>
        <Bell color="white" size={20} />
        <Text style={[s.label, { flex: 1 }]}>Sound</Text>
        <Switch label="Sound" value={alert} onChange={toggle} />
      </View>
      <View>
        <View style={s.row}>
          <Text style={s.label}>Volume</Text>
          <Text style={s.label}>{alert ? volume + '%' : 'Off'}</Text>
        </View>
        <Slider label="Volume" value={volume} disabled={!alert} onChange={adjust} />
      </View>
      <Checkbox label="High priority" checked={urgent} onChange={prioritize} />
      <Button
        variant="prominent"
        disabled={!name.trim()}
        onPress={() =>
          notify(
            name.trim() +
              ' · Every ' +
              (count === 1 ? '' : count + ' ') +
              period.toLowerCase() +
              (count === 1 ? '' : 's') +
              (urgent ? ' · High priority' : ''),
          )
        }
      >
        Preview
      </Button>
    </Card>
  )
}

const places = ['Lake Tahoe', 'Mont Blanc', 'Kyoto', 'Stockholm']
const filters = [
  { value: 'All', label: 'All places', icon: <List color="white" /> },
  { value: 'Saved', label: 'Saved places', icon: <Bookmark color="white" /> },
]
type Panel = 'actions' | 'dialog' | 'details' | null
export function Actions({ notify }: Notify) {
  const [saved, save] = useState(['Kyoto'])
  const [query, search] = useState('')
  const [expanded, expand] = useState(true)
  const [filter, select] = useState('All')
  const [place, choose] = useState(places[0]!)
  const [panel, show] = useState<Panel>(null)
  const close = () => show(null)
  const visible = places.filter(
    (p) =>
      (filter === 'All' || saved.includes(p)) && p.toLowerCase().includes(query.trim().toLowerCase()),
  )
  function toggle(p: string) {
    save(saved.includes(p) ? saved.filter((v) => v !== p) : [...saved, p])
    notify(saved.includes(p) ? 'Removed from saved places' : 'Saved ' + p)
  }
  return (
    <>
      <View style={s.row}>
        <Text style={s.heading}>Places</Text>
        <Toolbar label="Place actions" expanded={expanded}>
          <IconButton accessibilityLabel="Saved summary" onPress={() => show('details')}>
            <Layers color="white" size={21} />
          </IconButton>
          <IconButton accessibilityLabel="More actions" onPress={() => show('actions')}>
            <Ellipsis color="white" />
          </IconButton>
          <IconButton
            accessibilityLabel={expanded ? 'Hide tools' : 'Show tools'}
            accessibilityState={{ expanded }}
            onPress={() => expand(!expanded)}
          >
            {expanded ? <X size={20} color="white" /> : <SlidersHorizontal color="white" size={20} />}
          </IconButton>
        </Toolbar>
      </View>
      <SearchField label="Search places" value={query} onChange={search} placeholder="Search places" />
      <Card radius={28} tintColor="#0d193c59">
        {visible.map((p) => (
          <ListRow
            key={p}
            title={p}
            subtitle={saved.includes(p) ? 'Saved' : 'Add to saved places'}
            leading={<Heart color="white" fill={saved.includes(p) ? 'white' : 'none'} size={21} />}
            onPress={() => {
              choose(p)
              show('dialog')
            }}
          />
        ))}
        {!visible.length && <ListRow title="No places" subtitle="Try another search or filter." />}
      </Card>
      <Dock
        style={{ width: 148, alignSelf: 'center' }}
        label="Filter places"
        items={filters}
        value={filter}
        onChange={select}
      />
      <ActionSheet
        open={panel === 'actions'}
        label="Place actions"
        onClose={close}
        actions={[
          {
            label: 'Save all',
            onPress: () => {
              save(places)
              notify('All places saved')
            },
          },
          {
            label: 'Clear saved places',
            destructive: true,
            disabled: !saved.length,
            onPress: () => {
              save([])
              notify('Saved places cleared')
            },
          },
        ]}
      />
      <Dialog open={panel === 'dialog'} label={place} onClose={close}>
        <Button
          variant={saved.includes(place) ? 'destructive' : 'prominent'}
          onPress={() => {
            close()
            toggle(place)
          }}
        >
          {saved.includes(place) ? 'Remove' : 'Save'}
        </Button>
      </Dialog>
      <Sheet open={panel === 'details'} label="Saved places" onClose={close}>
        <View style={s.row}>
          <Star color="white" />
          <Badge>{saved.length + ' of ' + places.length}</Badge>
        </View>
        <Progress label="Saved" value={saved.length / places.length} />
        {saved.map((p) => (
          <ListRow
            key={p}
            title={p}
            trailing={
              <IconButton
                accessibilityLabel={'Remove ' + p}
                onPress={() => save(saved.filter((v) => v !== p))}
              >
                <Trash2 color="white" size={18} />
              </IconButton>
            }
          />
        ))}
      </Sheet>
    </>
  )
}
