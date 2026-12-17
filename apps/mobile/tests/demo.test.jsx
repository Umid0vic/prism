import React from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import App from '../src/App'
import {
  Button,
  Card,
  GlassGroup,
  Checkbox,
  Switch,
  Progress,
  Sheet,
  Dialog,
  SegmentedControl,
  ListRow,
  TextField,
} from '@prism-glass/native'
import { AccessibilityInfo, Text, Platform, StyleSheet } from 'react-native'
import { isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect'

// Jest has no native view manager or GPU. The actual SkSL program runs in
// tests/optics.test.mjs. Here we exercise the no-texture fallback and the UI.
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'))
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'))
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: 'Canvas',
  Path: 'Path',
  Group: 'Group',
  LinearGradient: 'LinearGradient',
  vec: (x, y) => ({ x, y }),
  Skia: { Data: { fromURI: async () => null }, Image: { MakeImageFromEncoded: () => null } },
}))
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
)
jest.mock('expo-glass-effect', () => ({
  isGlassEffectAPIAvailable: jest.fn(() => false),
  isLiquidGlassAvailable: jest.fn(() => false),
  GlassView: 'GlassView',
}))
jest.mock('expo-blur', () => ({ BlurView: 'BlurView', BlurTargetView: 'BlurTargetView' }))
jest.mock('@react-native-community/slider', () => 'NativeSlider')

function slide(label, value, min = 0, max = 100) {
  const slider = screen.getByLabelText(label)
  if (Platform.OS === 'ios') return fireEvent(slider, 'valueChange', value)
  fireEvent(slider, 'layout', { nativeEvent: { layout: { width: 236 } } })
  fireEvent(slider, 'responderGrant', { nativeEvent: { pageX: 1, pageY: 1 } })
  fireEvent(slider, 'responderRelease', {
    nativeEvent: { locationX: 18 + (200 * (value - min)) / (max - min) },
  })
}

test('optics and comparison stay interactive with no decoded texture', async () => {
  render(<App />)
  fireEvent.press(screen.getByLabelText('Optics'))
  slide('Refraction', 44)
  expect(screen.getByText('44%')).toBeTruthy()
  fireEvent.press(screen.getByLabelText('Reset optics'))
  expect(screen.getByText('72%')).toBeTruthy()
  fireEvent.press(screen.getByLabelText('Compare'))
  expect(screen.getByText('Standard blur')).toBeTruthy()
  fireEvent.press(screen.getByLabelText('Exit comparison'))
  fireEvent.press(screen.getByText('Start'))
  expect(screen.getByText('Running')).toBeTruthy()
  fireEvent.press(screen.getByText('Pause'))
  fireEvent.press(screen.getByLabelText('Controls'))
  fireEvent.changeText(screen.getByLabelText('Title'), 'Read')
  fireEvent.press(screen.getByText('Week'))
  fireEvent.press(screen.getByText('Preview'))
  expect(await screen.findByText('Read · Every week')).toBeTruthy()
})
test('progress is bounded and sheets are dismissible', () => {
  const close = jest.fn()
  const instance = render(
    <Card mode="solid">
      <Progress value={2} label="Download" />
    </Card>,
  )
  expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(100)
  instance.rerender(
    <Card mode="solid">
      <Sheet label="More" open onClose={close}>
        <Text>Body</Text>
      </Sheet>
    </Card>,
  )
  fireEvent.press(screen.getByLabelText('Close'))
  expect(close).toHaveBeenCalledTimes(1)
})

test('system glass is gated on platform, availability and mode', () => {
  isGlassEffectAPIAvailable.mockReturnValue(true)
  isLiquidGlassAvailable.mockReturnValue(true)
  const instance = render(
    <Card mode="system">
      <Text>Hello</Text>
    </Card>,
  )
  expect(JSON.stringify(instance.toJSON()).includes('"type":"GlassView"')).toBe(Platform.OS === 'ios')
  instance.rerender(<Card mode="solid" />)
  expect(JSON.stringify(instance.toJSON())).not.toContain('GlassView')
})

test('lens study keeps position and optical layers separate from the main demo', () => {
  render(<App />)
  fireEvent.press(screen.getByLabelText('Lens study'))
  slide('Lens position', 23, -38, 38)
  expect(StyleSheet.flatten(screen.getByLabelText('Horizon lens').props.style).top).toBe(18)
  fireEvent.press(screen.getByRole('tab', { name: 'Blur' }))
  expect(screen.getByRole('tab', { name: 'Blur' }).props.accessibilityState.selected).toBe(true)
  fireEvent.press(screen.getByRole('tab', { name: 'Glass' }))
  expect(screen.getByRole('tab', { name: 'Glass' }).props.accessibilityState.selected).toBe(true)
  fireEvent.press(screen.getByLabelText('Optics'))
  fireEvent.press(screen.getByLabelText('Horizon'))
  expect(screen.getByLabelText('Horizon').props.accessibilityState.selected).toBe(true)
})

test('the timer keeps its duration and paused state across tabs', () => {
  render(<App />)
  fireEvent.press(screen.getByText('15 min'))
  fireEvent.press(screen.getByText('Start'))
  fireEvent.press(screen.getByText('Pause'))
  fireEvent.press(screen.getByLabelText('Controls'))
  fireEvent.press(screen.getByLabelText('Timer'))
  expect(screen.getByText('15:00')).toBeTruthy()
  fireEvent.press(screen.getByLabelText('Reset timer'))
  expect(screen.getByText('Ready')).toBeTruthy()
})

test('places support search, clear, filter, modal actions and dismissal', () => {
  render(<App />)
  fireEvent.press(screen.getByLabelText('Actions'))
  fireEvent.changeText(screen.getByLabelText('Search places'), 'Ky')
  expect(screen.queryByText('Lake Tahoe')).toBeNull()
  fireEvent.press(screen.getByLabelText('Clear search'))
  fireEvent.press(screen.getByText('Lake Tahoe'))
  fireEvent.press(screen.getByText('Save'))
  fireEvent.press(screen.getByLabelText('Saved places'))
  expect(screen.getByText('Lake Tahoe')).toBeTruthy()
  expect(screen.queryByText('Stockholm')).toBeNull()
  fireEvent.press(screen.getByLabelText('More actions'))
  fireEvent.press(screen.getByText('Clear saved places'))
  expect(screen.getByText('No places')).toBeTruthy()
  fireEvent.press(screen.getByLabelText('More actions'))
  expect(screen.getByText('Clear saved places')).toBeDisabled()
  fireEvent.press(screen.getByText('Cancel'))
  expect(screen.queryByText('Save all')).toBeNull()
})

test('steppers respect limits and sound controls disable the slider', () => {
  render(<App />)
  fireEvent.press(screen.getByLabelText('Controls'))
  expect(screen.getByLabelText('Decrease interval')).toBeDisabled()
  fireEvent.press(screen.getByLabelText('Increase interval'))
  expect(screen.getByText('Every 2')).toBeTruthy()
  const sound = screen.getByLabelText('Sound')
  if (Platform.OS === 'ios') fireEvent(sound, 'valueChange', false)
  else {
    fireEvent(screen.getByLabelText('Volume'), 'accessibilityAction', {
      nativeEvent: { actionName: 'increment' },
    })
    expect(screen.getByText('66%')).toBeTruthy()
    fireEvent.press(sound)
  }
  expect(screen.getByText('Off')).toBeTruthy()
  expect(screen.getByLabelText('Volume')).toBeDisabled()
})

test('Android slider rejects vertical scroll gestures and accepts horizontal drags', () => {
  if (Platform.OS !== 'android') return
  render(<App />)
  fireEvent.press(screen.getByLabelText('Controls'))
  const slider = screen.getByLabelText('Volume')
  fireEvent(slider, 'layout', { nativeEvent: { layout: { width: 236 } } })
  const point = (x, y) => ({ nativeEvent: { pageX: x, pageY: y, locationX: x } })
  fireEvent(slider, 'responderGrant', point(10, 10))
  fireEvent(slider, 'responderMove', point(11, 60))
  fireEvent(slider, 'responderRelease', point(12, 65))
  expect(screen.getByText('65%')).toBeTruthy()
  fireEvent(slider, 'responderGrant', point(30, 10))
  fireEvent(slider, 'responderMove', point(118, 11))
  expect(screen.getByText('50%')).toBeTruthy()
  fireEvent(slider, 'responderRelease', point(280, 10))
  expect(screen.getByText('100%')).toBeTruthy()
})

test('toolbars fold into a single action and restore accessible buttons', () => {
  render(<App />)
  fireEvent.press(screen.getByLabelText('Actions'))
  fireEvent.press(screen.getByLabelText('Hide tools'))
  expect(screen.queryByLabelText('More actions')).toBeNull()
  fireEvent.press(screen.getByLabelText('Show tools'))
  expect(screen.getByLabelText('More actions')).toBeEnabled()
})

test('drag selection respects scrolling, cancellation and disabled items', () => {
  const choose = jest.fn()
  const items = ['A', 'B', 'C'].map((value) => ({ value, label: value, disabled: value === 'B' }))
  render(<SegmentedControl label="Range" items={items} value="A" onChange={choose} />)
  const row = screen.getByLabelText('Range').children[0]
  row.instance.measure.mockImplementation((fn) => fn(0, 0, 306, 50, 10, 20))
  fireEvent(row, 'layout', { nativeEvent: { layout: { width: 306, height: 50 } } })
  const point = (x, y = 46) => ({ nativeEvent: { pageX: x, pageY: y } })
  fireEvent(row, 'touchStart', point(50))
  expect(fireEvent(row, 'moveShouldSetResponderCapture', point(53, 65))).toBe(false)
  expect(fireEvent(row, 'moveShouldSetResponderCapture', point(85))).toBe(true)
  fireEvent(row, 'responderGrant', point(85))
  fireEvent(row, 'responderMove', point(245))
  expect(choose).not.toHaveBeenCalled()
  fireEvent(row, 'responderTerminate')
  for (const x of [155, 330, 265]) {
    fireEvent(row, 'touchStart', point(50))
    fireEvent(row, 'responderGrant', point(75))
    fireEvent(row, 'responderRelease', point(x))
  }
  expect(choose.mock.calls).toEqual([['C']])
})

test('a selection preview drops stale measurements and follows only its starting finger', () => {
  const choose = jest.fn()
  const items = ['A', 'B', 'C'].map((value) => ({ value, label: value }))
  render(<SegmentedControl label="Range" items={items} value="A" onChange={choose} />)
  const row = screen.getByLabelText('Range').children[0]
  fireEvent(row, 'layout', { nativeEvent: { layout: { width: 306, height: 50 } } })
  const measure = jest.fn()
  row.instance.measure.mockImplementation(measure)
  const point = (identifier, pageX) => ({ nativeEvent: { pageX, pageY: 28, identifier } })
  fireEvent(row, 'touchStart', point('0', 145))
  fireEvent(row, 'touchEnd', point('0', 145))
  fireEvent(row, 'touchStart', point('1', 140))
  act(() => measure.mock.calls[0][0](0, 0, 306, 50, 0, 0))
  expect(fireEvent(row, 'moveShouldSetResponderCapture', point('1', 160))).toBe(false)
  act(() => measure.mock.calls[1][0](0, 0, 306, 50, 0, 0))
  fireEvent(row, 'touchStart', point('2', 185))
  fireEvent(row, 'touchEnd', point('2', 195))
  expect(fireEvent(row, 'moveShouldSetResponderCapture', point('2', 225))).toBe(false)
  expect(fireEvent(row, 'moveShouldSetResponderCapture', point('1', 160))).toBe(true)
  fireEvent(row, 'responderGrant', point('1', 165))
  fireEvent(row, 'touchCancel', point('1', 190))
  expect(fireEvent(row, 'moveShouldSetResponderCapture', point('1', 230))).toBe(false)
  expect(choose).not.toHaveBeenCalled()
})

test('panel controls select a sort order and require an explicit removal', () => {
  render(<App />)
  fireEvent.press(screen.getByLabelText('Panels'))
  fireEvent.press(screen.getByText('Sort by Date'))
  expect(screen.getByLabelText('Date').props.accessibilityState.checked).toBe(true)
  fireEvent.press(screen.getByLabelText('Name'))
  expect(screen.getByText('Sort by Name')).toBeTruthy()
  fireEvent.press(screen.getByText('Remove photo'))
  fireEvent.press(screen.getByText('Cancel'))
  fireEvent.press(screen.getByText('Remove photo'))
  fireEvent.press(screen.getByText('Remove'))
  expect(screen.getByText('Restore photo')).toBeTruthy()
  fireEvent.press(screen.getByText('Photo details'))
  expect(screen.getByText('June 12, 2026 · 4.2 MB')).toBeTruthy()
  fireEvent.press(screen.getByLabelText('Close'))
  expect(screen.queryByText('June 12, 2026 · 4.2 MB')).toBeNull()
})

test('grouped albums keep their own selection when a touch is canceled or a neighbor is pressed', () => {
  render(<App />)
  fireEvent.press(screen.getByLabelText('Panels'))
  const first = screen.getByRole('button', { name: 'Favorite Tahoe' })
  const second = screen.getByRole('button', { name: 'Favorite Big Sur' })
  fireEvent(first, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 132, height: 112 } } })
  const touch = { identifier: '0', pageX: 80, pageY: 210, locationX: 66, locationY: 56 }
  fireEvent(first, 'touchStart', { nativeEvent: touch })
  fireEvent(first, 'touchMove', { nativeEvent: { ...touch, pageX: 160 } })
  fireEvent(first, 'touchCancel', { nativeEvent: touch })
  expect(first.props.accessibilityState.selected).toBe(true)
  expect(second.props.accessibilityState.selected).toBe(false)
  fireEvent.press(second)
  expect(first.props.accessibilityState.selected).toBe(true)
  expect(second.props.accessibilityState.selected).toBe(true)
  fireEvent.press(first)
  expect(first.props.accessibilityState.selected).toBe(false)
  expect(second.props.accessibilityState.selected).toBe(true)
})

test('a glass column respects disabled cards and the independent controls of a passive card', () => {
  const open = jest.fn()
  const unavailable = jest.fn()
  const refresh = jest.fn()
  render(
    <GlassGroup label="Albums" direction="column" gap={6}>
      <Card accessibilityLabel="Open" onPress={open}>
        <Text>Recents</Text>
      </Card>
      <Card accessibilityLabel="Archive" onPress={unavailable} disabled>
        <Text>Older photos</Text>
      </Card>
      <Card>
        <Button accessibilityLabel="Refresh" onPress={refresh}>
          Refresh
        </Button>
      </Card>
    </GlassGroup>,
  )
  expect(screen.getByLabelText('Albums')).toHaveStyle({ flexDirection: 'column', gap: 6 })
  expect(screen.getAllByRole('button')).toHaveLength(3)
  const disabled = screen.getByRole('button', { name: 'Archive' })
  expect(disabled).toBeDisabled()
  fireEvent.press(disabled)
  expect(unavailable).not.toHaveBeenCalled()
  fireEvent.press(screen.getByRole('button', { name: 'Refresh' }))
  expect(refresh).toHaveBeenCalledTimes(1)
  expect(open).not.toHaveBeenCalled()
  fireEvent.press(screen.getByRole('button', { name: 'Open' }))
  expect(open).toHaveBeenCalledTimes(1)
  expect(refresh).toHaveBeenCalledTimes(1)
})

test('a canceled zoom gesture does not change the value', () => {
  render(<App />)
  fireEvent.press(screen.getByLabelText('Panels'))
  const plus = screen.getByLabelText('Increase zoom')
  fireEvent(plus, 'layout', { nativeEvent: { layout: { x: 140, y: 0, width: 44, height: 44 } } })
  const touch = { identifier: '1', pageX: 100, pageY: 50, locationX: 22, locationY: 22 }
  fireEvent(plus, 'touchStart', { nativeEvent: touch })
  fireEvent(plus, 'touchMove', { nativeEvent: { ...touch, pageX: 46 } })
  fireEvent(plus, 'touchCancel', { nativeEvent: touch })
  expect(screen.getByText('100%')).toBeTruthy()
  fireEvent.press(plus)
  expect(screen.getByText('125%')).toBeTruthy()
  fireEvent.press(screen.getByLabelText('Actual size'))
  expect(screen.getByText('100%')).toBeTruthy()
})

test('the photo tools preserve independent actions on cancel and release', () => {
  render(<App />)
  fireEvent.press(screen.getByLabelText('Panels'))
  const heart = screen.getByLabelText('heart')
  const bookmark = screen.getByLabelText('bookmark')
  fireEvent(heart, 'layout', { nativeEvent: { layout: { x: 0, y: 1, width: 61, height: 48 } } })
  const touch = { identifier: '0', pageX: 100, pageY: 210, locationX: 30, locationY: 24 }
  fireEvent(heart, 'touchStart', { nativeEvent: touch })
  fireEvent(heart, 'touchMove', { nativeEvent: { ...touch, pageX: 122 } })
  fireEvent(heart, 'touchCancel', { nativeEvent: touch })
  expect(heart.props.accessibilityState.selected).toBe(false)
  fireEvent.press(heart)
  expect(heart.props.accessibilityState.selected).toBe(true)
  expect(bookmark.props.accessibilityState.selected).toBe(false)
  fireEvent.press(bookmark)
  expect(bookmark.props.accessibilityState.selected).toBe(true)
  fireEvent.press(screen.getByLabelText('Clear marks'))
  expect(heart.props.accessibilityState.selected).toBe(false)
  expect(bookmark.props.accessibilityState.selected).toBe(false)
})

test('expandable sheet supports accessible actions and confirmation', async () => {
  const close = jest.fn(),
    confirm = jest.fn()
  render(
    <Sheet open expandable label="Photos" onClose={close} onConfirm={confirm}>
      <Text>Lake Tahoe</Text>
    </Sheet>,
  )
  fireEvent.press(screen.getByLabelText('Expand sheet'))
  const grip = await screen.findByLabelText('Collapse sheet')
  fireEvent(grip, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } })
  expect(await screen.findByLabelText('Expand sheet')).toBeTruthy()
  fireEvent.press(screen.getByLabelText('Done'))
  expect(confirm).toHaveBeenCalledTimes(1)
  fireEvent.press(screen.getByLabelText('Close'))
  expect(close).toHaveBeenCalledTimes(1)
})

test('form has a static title, separate confirmation and accessible dismissal', () => {
  const close = jest.fn(),
    confirm = jest.fn()
  render(
    <Dialog open form label="Photo details" onClose={close} onConfirm={confirm}>
      <Text>Photo 1</Text>
    </Dialog>,
  )
  const title = screen.getByRole('header', { name: 'Photo details' })
  expect(screen.queryByLabelText('Expand sheet')).toBeNull()
  fireEvent.press(screen.getByRole('button', { name: 'Done' }))
  expect(confirm).toHaveBeenCalledTimes(1)
  expect(close).not.toHaveBeenCalled()
  fireEvent(title, 'accessibilityEscape')
  fireEvent.press(screen.getByLabelText('Close'))
  expect(close).toHaveBeenCalledTimes(2)
})

test.each(['sheet', 'form'])('%s keeps the list under the header and honors fixed colors', (kind) => {
  const Panel = kind === 'sheet' ? Sheet : Dialog
  const panel = (colorScheme) => (
    <Panel
      open
      {...(kind === 'sheet' ? { expandable: true } : { form: true })}
      label="Editor"
      colorScheme={colorScheme}
      onClose={() => {}}
    >
      <TextField accessibilityLabel="Title" />
      <ListRow title="Photo" />
    </Panel>
  )
  const view = render(panel('light'))
  const list = screen.getByLabelText('Editor')
  expect(list.props.contentContainerStyle.paddingTop).toBe(kind === 'sheet' ? 100 : 104)
  expect(list.props.scrollIndicatorInsets.top).toBe(kind === 'sheet' ? 70 : 74)
  expect(StyleSheet.flatten(screen.getByText('Photo').props.style).color).toBe('#111')
  expect(StyleSheet.flatten(screen.getByLabelText('Title').props.style).color).toBe('#111')
  expect(JSON.stringify(view.toJSON())).toContain('linear-gradient')
  view.rerender(panel('dark'))
  expect(StyleSheet.flatten(screen.getByText('Photo').props.style).color).toBe('white')
  expect(StyleSheet.flatten(screen.getByLabelText('Title').props.style).color).toBe('white')
})

test('iOS Reduce Transparency removes the header glass', async () => {
  if (Platform.OS !== 'ios') return
  isGlassEffectAPIAvailable.mockReturnValue(true)
  isLiquidGlassAvailable.mockReturnValue(true)
  const preference = AccessibilityInfo.isReduceTransparencyEnabled
  AccessibilityInfo.isReduceTransparencyEnabled = jest.fn().mockResolvedValue(true)
  try {
    const view = render(
      <Dialog open form label="Editor" onClose={() => {}}>
        <Text>Photo</Text>
      </Dialog>,
    )
    expect(JSON.stringify(view.toJSON())).toContain('GlassView')
    await waitFor(() => {
      expect(JSON.stringify(view.toJSON())).not.toContain('GlassView')
    })
  } finally {
    AccessibilityInfo.isReduceTransparencyEnabled = preference
    isGlassEffectAPIAvailable.mockReturnValue(false)
    isLiquidGlassAvailable.mockReturnValue(false)
  }
})

test('checkbox uses the controlled value and disables its entire target', async () => {
  const change = jest.fn()
  const view = (checked, disabled) => (
    <Checkbox label="Keep offline" checked={checked} disabled={disabled} onChange={change} />
  )
  const { rerender } = render(view(false, false))
  await act(async () => {})
  const box = () => screen.getByRole('checkbox', { name: 'Keep offline' })
  fireEvent.press(box())
  expect(change).toHaveBeenCalledWith(true)
  expect(box().props.accessibilityState.checked).toBe(false)
  rerender(view(true, true))
  fireEvent.press(box())
  expect(change).toHaveBeenCalledTimes(1)
  expect(box().props.accessibilityState.checked).toBe(true)
})
test('an actionable card exposes one button and leaves a passive card alone', () => {
  const press = jest.fn()
  render(
    <>
      <Card accessibilityLabel="Forecast" onPress={press}>
        <Text>22°</Text>
      </Card>
      <Card>
        <Text>Clouds</Text>
      </Card>
    </>,
  )
  fireEvent.press(screen.getByRole('button', { name: 'Forecast' }))
  expect(press).toHaveBeenCalledTimes(1)
  expect(screen.getAllByRole('button')).toHaveLength(1)
})
if (Platform.OS === 'android')
  test('switch drag previews before release', () => {
    const change = jest.fn()
    render(<Switch label="Sound" value={true} onChange={change} />)
    const toggle = screen.getByRole('switch')
    fireEvent(toggle, 'pressIn', { nativeEvent: { pageX: 60 } })
    fireEvent(toggle, 'touchMove', { nativeEvent: { pageX: 35 } })
    expect(change).not.toHaveBeenCalled()
    fireEvent(toggle, 'pressOut')
    fireEvent.press(toggle)
    expect(change).toHaveBeenCalledWith(false)
  })
