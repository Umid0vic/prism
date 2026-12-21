import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo, Text, Platform, StyleSheet } from 'react-native'
import { Glass, GlassMorph, TabBar, TextHighlight } from '@prism-glass/native/expo'
import { isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect'
jest.mock('expo-glass-effect', () => ({
  isGlassEffectAPIAvailable: jest.fn(() => true),
  isLiquidGlassAvailable: jest.fn(() => true),
  GlassView: 'GlassView',
}))
jest.mock('expo-blur', () => ({ BlurView: 'BlurView', BlurTargetView: 'BlurTargetView' }))
const surfaces = [
  ['glass', (props) => <Glass radius={22} color="#c0ffee" finish {...props} />],
  [
    'morph',
    (props) => (
      <GlassMorph state="idle" color="#c0ffee" {...props}>
        <Text>Body</Text>
      </GlassMorph>
    ),
  ],
]
const findTint = (instance) =>
  instance.UNSAFE_root.findAll(
    (node) =>
      node.type === 'View' && StyleSheet.flatten(node.props.style)?.backgroundColor === '#c0ffee',
  ).map((node) => StyleSheet.flatten(node.props.style)?.opacity)
test.each(surfaces)(
  '%s opts in to native clear glass and leaves the tint translucent',
  (_, surface) => {
    const instance = render(surface({ material: 'clear', opacity: 0.21 }))
    expect(findTint(instance)).toEqual([0.21])
    if (Platform.OS === 'ios') {
      expect(instance.UNSAFE_getByType('GlassView').props.glassEffectStyle).toBe('clear')
    } else {
      expect(JSON.stringify(instance.toJSON())).not.toContain('BlurView')
    }
    instance.rerender(surface({}))
    expect(findTint(instance)).toEqual([Platform.OS === 'ios' ? 0.66 : 0.95])
  },
)
test.each(surfaces)('%s passes the selected radius to fallback blur', (_, surface) => {
  const descriptor = Object.getOwnPropertyDescriptor(Platform, 'Version')
  try {
    Object.defineProperty(Platform, 'Version', { value: 34, configurable: true })
    isGlassEffectAPIAvailable.mockReturnValue(false)
    isLiquidGlassAvailable.mockReturnValue(false)
    const target = { current: null }
    const instance = render(surface({ blur: 7, blurTarget: target, material: 'clear' }))
    expect(instance.UNSAFE_getByType('BlurView').props.intensity).toBe(28)
    instance.rerender(surface({ blur: 1000, blurTarget: target }))
    expect(instance.UNSAFE_getByType('BlurView').props.intensity).toBe(100)
  } finally {
    if (descriptor) Object.defineProperty(Platform, 'Version', descriptor)
    else delete Platform.Version
    isGlassEffectAPIAvailable.mockReturnValue(true)
    isLiquidGlassAvailable.mockReturnValue(true)
  }
})
test('selection feedback and the moving SVG use the measured choice bounds', () => {
  const onChange = jest.fn(),
    onSelectionFeedback = jest.fn()
  const instance = render(
    <TabBar
      value="A"
      color="#111"
      items={[
        { value: 'A', label: 'A' },
        { value: 'B', label: 'B' },
      ]}
      renderItem={(item) => <Text>{item.label}</Text>}
      onChange={onChange}
      onSelectionFeedback={onSelectionFeedback}
      reduceMotion
    />,
  )
  for (const [index, name] of ['A', 'B'].entries())
    fireEvent(screen.getByRole('tab', { name }), 'layout', {
      nativeEvent: { layout: { x: index * 80, y: 0, width: 80, height: 48 } },
    })
  const output = JSON.stringify(instance.toJSON())
  expect(output).toContain('glint')
  expect(output).toContain('rim')
  fireEvent.press(screen.getByRole('tab', { name: 'A' }))
  fireEvent.press(screen.getByRole('tab', { name: 'B' }))
  expect(onChange).toHaveBeenCalledTimes(2)
  expect(onSelectionFeedback).toHaveBeenCalledTimes(1)
})
test('the text highlight honors the row geometry and reduced motion', () => {
  const draw = (y) => (
    <TextHighlight
      color="#abc"
      edge="#121614"
      box={{ x: 14, y, width: 52, height: 25 }}
      testID="highlight"
      radius={3}
      direction="rtl"
      reduceMotion
    />
  )
  const instance = render(draw(32))
  expect(screen.getByTestId('highlight', { includeHiddenElements: true })).toHaveStyle({
    top: 32,
    height: 25,
  })
  instance.rerender(draw(57))
  expect(screen.getByTestId('highlight', { includeHiddenElements: true })).toHaveStyle({
    top: 57,
    height: 25,
  })
  expect(screen.queryByTestId('highlight-exit', { includeHiddenElements: true })).toBeNull()
})
test('Reduce Transparency makes both surfaces opaque', async () => {
  if (Platform.OS !== 'ios') return
  const saved = AccessibilityInfo.isReduceTransparencyEnabled
  AccessibilityInfo.isReduceTransparencyEnabled = jest.fn().mockResolvedValue(true)
  try {
    const instance = render(
      <>
        {surfaces[0][1]({ material: 'clear', opacity: 0.14 })}
        {surfaces[1][1]({ material: 'clear', opacity: 0.18 })}
      </>,
    )
    await waitFor(() => expect(findTint(instance)).toEqual([1, 1]))
    expect(JSON.stringify(instance.toJSON())).not.toContain('GlassView')
  } finally {
    AccessibilityInfo.isReduceTransparencyEnabled = saved
  }
})
