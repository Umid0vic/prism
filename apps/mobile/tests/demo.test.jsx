import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import App from '../src/App'
import { Card, Progress, Sheet } from '@prism-glass/native'
import { Text, Platform } from 'react-native'
import { isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect'

// Jest has no native view manager or GPU. The actual SkSL program runs in
// tests/optics.test.mjs. Here we exercise the no-texture fallback and the UI.
jest.mock('@shopify/react-native-skia', () => ({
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

test('optics and comparison stay interactive with no decoded texture', async () => {
  render(<App />)
  fireEvent(screen.getByLabelText('Refraction'), 'valueChange', 44)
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
  fireEvent(screen.getByLabelText('Lens position'), 'valueChange', 23)
  expect(screen.getByLabelText('Horizon lens').props.style).toEqual(
    expect.arrayContaining([expect.objectContaining({ top: 18 })]),
  )
  fireEvent.press(screen.getByRole('tab', { name: 'Blur' }))
  expect(screen.getByRole('tab', { name: 'Blur' }).props.accessibilityState.selected).toBe(true)
  fireEvent.press(screen.getByRole('tab', { name: 'Glass' }))
  expect(screen.getByRole('tab', { name: 'Glass' }).props.accessibilityState.selected).toBe(true)
  fireEvent.press(screen.getByLabelText('Horizon'))
  expect(screen.getByLabelText('Horizon').props.accessibilityState.selected).toBe(true)
})
