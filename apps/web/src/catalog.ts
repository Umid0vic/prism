import horizon from '../../../assets/horizon.png'
import alps from '../../../assets/alps.webp'
import petal from '../../../assets/petal.webp'
import surf from '../../../assets/surf.webp'
import cloud from '../../../assets/cloud.webp'
import dusk from '../../../assets/dusk.png'
import wave from '../../../assets/wave.png'
import bloom from '../../../assets/bloom.png'
import grid from '../../../assets/grid.png'
export const backgrounds = { alps, petal, surf, cloud, dusk, wave, bloom, grid, horizon }
export type Background = keyof typeof backgrounds
type Category = 'Actions' | 'Navigation' | 'Inputs' | 'Surfaces' | 'Feedback' | 'Overlays'
type Prop = [string, string, string]
const choices: Prop[] = [
  ['items', 'Item<T>[]', 'Unique string values with a label, optional icon and disabled flag.'],
  ['value', 'T', 'Current selection.'],
  ['onChange', '(value: T) => void', 'Called when an enabled option is chosen.'],
  ['label', 'string', 'Accessible name of the group.'],
]
const overlay: Prop[] = [
  ['open', 'boolean', 'Controls visibility.'],
  ['onClose', '() => void', 'Close request from the backdrop, close button or system dismissal.'],
  ['label', 'string', 'Accessible name for the panel.'],
  ['children', 'ReactNode', 'Panel contents.'],
]
const surface: Prop[] = [
  ['radius', 'number', 'Corner radius in logical pixels. Defaults to 24.'],
  ['optics', 'Partial<Optics>', 'Local overrides for the surrounding scene.'],
  ['mode', 'liquid | blur | solid', 'Liquid is the default. Native also supports system.'],
  [
    'sampleAt',
    '[number, number]',
    'Override the sampled top-left position in viewport coordinates on web, or scene coordinates on native.',
  ],
  ['tilt', 'number', 'Web only. Rotation in degrees with corrected texture sampling.'],
  ['tintColor', 'string', 'Native only. Color of the top coat.'],
]
const action: Prop[] = [
  ['children', 'ReactNode', 'The button label or icon.'],
  ['onClick / onPress', '() => void', 'Action handler for web or native.'],
  ['disabled', 'boolean', 'Disables activation and dims the button.'],
]
const input: Prop[] = [
  ['label', 'string', 'Accessible name.'],
  ['disabled', 'boolean', 'Prevent changes while the control is unavailable.'],
]
function entry<T extends string>(
  id: T,
  name: string,
  category: Category,
  bg: Background,
  summary: string,
  tip: string,
  props: Prop[],
) {
  return { id, name, category, bg, summary, tip, props }
}
export const catalog = [
  entry(
    'button',
    'Button',
    'Actions',
    'petal',
    'A glass action that compresses on contact and springs back on release.',
    'Use a verb for the label. For a toggle, expose its pressed state and keep the accessible label stable.',
    action,
  ),
  entry(
    'segmented-control',
    'Segmented control',
    'Navigation',
    'surf',
    'Switch between mutually exclusive views with a traveling selection lens.',
    'Choose short labels of similar length. Each option remains focusable and exposes its selected state.',
    choices,
  ),
  entry(
    'switch',
    'Switch',
    'Inputs',
    'cloud',
    'A two-state control for settings that take effect immediately.',
    'Keep the label independent of the current state. On the web, press Space to toggle.',
    [
      ...input,
      ['checked / value', 'boolean', 'The current setting for web or native.'],
      ['onChange', '(next: boolean) => void', 'Receives the requested state.'],
    ],
  ),
  entry(
    'slider',
    'Slider',
    'Inputs',
    'wave',
    'Adjust a continuous value with a draggable thumb or keyboard arrows.',
    'Give the control a descriptive name. Keep a visible reading for precision adjustments.',
    [
      ...input,
      ['value', 'number', 'Controlled value.'],
      ['onChange', '(next: number) => void', 'Runs during adjustment.'],
      ['min / max', 'number', 'Range limits. Defaults to 0 and 100.'],
      ['step', 'number', 'Distance between stops. Defaults to 1.'],
    ],
  ),
  entry(
    'card',
    'Card',
    'Surfaces',
    'dusk',
    'Group related content on one refractive surface.',
    'Add padding around text so the curved shoulder stays clear of the content. Use a stronger tint on busy images.',
    surface,
  ),
  entry(
    'dock',
    'Dock',
    'Navigation',
    'bloom',
    'A floating strip of shortcuts with spring feedback and neighboring icon magnification on web.',
    'Provide a label even for icon-only items. Keep frequently used destinations close together.',
    choices,
  ),
  entry(
    'text-field',
    'Text field',
    'Inputs',
    'cloud',
    'A text input designed to sit inside a glass panel.',
    'Provide a persistent label in addition to the placeholder. The underlying input retains platform editing and focus behavior.',
    [
      ['value', 'string', 'Text to show.'],
      ['onChange / onChangeText', 'callback', 'The input event on web or the next string on native.'],
      ['placeholder', 'string', 'Hint shown while empty.'],
    ],
  ),
  entry(
    'icon-button',
    'Icon button',
    'Actions',
    'petal',
    'A compact action with an icon and an explicit accessible name.',
    'A visible focus ring and a label are essential when the icon has no accompanying text.',
    [
      ...action,
      ['aria-label / accessibilityLabel', 'string', 'Required name for assistive technology.'],
    ],
  ),
  entry(
    'tab-bar',
    'Tab bar',
    'Navigation',
    'alps',
    'A floating navigation bar with icons above short labels.',
    'Connect onChange to the parent router and pass its current destination back as value.',
    choices,
  ),
  entry(
    'dialog',
    'Dialog',
    'Overlays',
    'wave',
    'Direct attention to a task in a centered modal.',
    'Set open to false in onClose. Include a clear way to leave the dialog and test keyboard focus restoration.',
    overlay,
  ),
  entry(
    'sheet',
    'Sheet',
    'Overlays',
    'surf',
    'Present contextual actions in a panel at the bottom of the screen.',
    'Make content scrollable if it could exceed the available height. Respect the device safe area.',
    overlay,
  ),
  entry(
    'toast',
    'Toast',
    'Feedback',
    'dusk',
    'Announce a brief update without interrupting the current interaction.',
    'Use a stable dismissal callback. Keep important or actionable updates visible until dismissed.',
    [
      ['duration', 'number', 'Time in milliseconds. Defaults to 3200. Use 0 for manual dismissal.'],
      ['onDismiss', '() => void', 'Request removal when the timer expires.'],
      ['children', 'ReactNode', 'Short status message.'],
    ],
  ),
  entry(
    'progress',
    'Progress',
    'Feedback',
    'bloom',
    'Show how much of a known task has finished.',
    'Use a value between zero and one and name the task for assistive technology.',
    [
      ['value', 'number', 'Normalized completion. Out-of-range values are clamped.'],
      ['label', 'string', 'Accessible name of the task.'],
    ],
  ),
  entry(
    'badge',
    'Badge',
    'Feedback',
    'petal',
    'Highlight a small piece of status information.',
    'Include the state in the text so meaning does not depend on color alone.',
    [['children', 'string', 'A short status or count.']],
  ),
  entry(
    'glass',
    'Glass',
    'Surfaces',
    'grid',
    'The base optical surface. Bend the image behind any group of children.',
    'Set the size on the surface. The image follows the glass when it moves, while the children remain sharp.',
    surface,
  ),
  entry(
    'glass-scene',
    'Glass scene',
    'Surfaces',
    'alps',
    'Register a single image as the optical source for a group of lenses.',
    'Use an opaque, high-contrast image. Custom shaders sample this image and cannot see unrelated content drawn over it.',
    [
      ['src / source', 'string / number | string', 'Web image URL, or native asset ID or URI.'],
      ['local', 'boolean', 'Web only. Fit the image to the scene instead of the viewport.'],
      ['optics', 'Partial<Optics>', 'Defaults inherited by the surfaces in this scene.'],
      ['onImageError', '(error: unknown) => void', 'Native image decode error handler.'],
    ],
  ),
]
export type Entry = (typeof catalog)[number]
export type Id = Entry['id']
export const guides = [
  { id: '', name: 'Get started', summary: 'Install the packages and render your first surface.' },
  { id: '/optics', name: 'Optics', summary: 'Tune the lens and understand its rendering model.' },
  { id: '/accessibility', name: 'Accessibility', summary: 'Motion, transparency, contrast and focus.' },
]
export const guideLinks = [
  ...guides.map((g) => ({ path: '/docs' + g.id, name: g.name, group: 'Guide' })),
  ...catalog.map((c) => ({ path: '/docs/' + c.id, name: c.name, group: c.category })),
]
export const version = '1.2.0'
