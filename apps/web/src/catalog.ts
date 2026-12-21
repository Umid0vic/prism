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
  ['disabled', 'boolean', 'Disable all items.'],
]
const overlay: Prop[] = [
  ['open', 'boolean', 'Controls visibility.'],
  ['onClose', '() => void', 'Close request from the backdrop, close button or system dismissal.'],
  ['label', 'string', 'Accessible name for the panel.'],
  ['anchorRef', 'RefObject', 'Optional source control. Pass the panel props from useOverlay().'],
  ['children', 'ReactNode', 'Panel contents.'],
]
const material: Prop = [
  'material',
  'regular | clear',
  'Clear glass reduces blur and disables adaptive contrast. Local optics take precedence.',
]
const surface: Prop[] = [
  material,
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
  material,
  [
    'variant',
    'glass | prominent | plain | destructive',
    'Use prominent for the primary action. The default is glass.',
  ],
  ['children', 'ReactNode', 'The button label or icon.'],
  ['onPress', '() => void', 'Action handler on both platforms. Web onClick takes precedence.'],
  ['radius', 'number', 'Override the default rounded shape in logical points.'],
  ['optics', 'Partial<Optics>', 'Override scene settings for an individual button.'],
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
    'Hold the button and pull in any direction. The glass stretches and springs back on release.',
    'Use a verb for the label. For a toggle, expose its pressed state and keep the accessible label stable.',
    action,
  ),
  entry(
    'segmented-control',
    'Segmented control',
    'Navigation',
    'surf',
    'Tap a segment or slide across the glass. Release to select a view.',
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
      ['accentColor', 'string', 'Track color when the switch is on.'],
      ['checked / value', 'boolean', 'The current setting for web or native.'],
      ['onChange', '(next: boolean) => void', 'Receives the requested state.'],
    ],
  ),
  entry(
    'button-group',
    'Button group',
    'Actions',
    'alps',
    'Hold the center button. Drag toward the plus sign to join the glass on that side.',
    'Use a row of direct Button or IconButton children. Each button keeps its original tap area.',
    [
      ['label', 'string', 'Accessible name for the group.'],
      ['gap', 'number', 'Space between buttons. The default is 12.'],
      ['children', 'ReactNode', 'Buttons and icon buttons.'],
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
      ['accentColor', 'string', 'Color of the active track.'],
    ],
  ),
  entry(
    'card',
    'Card',
    'Surfaces',
    'dusk',
    'Group related content on one refractive surface.',
    'Press the weather card to change the material. For a card with separate controls, omit the card action.',
    [
      ...surface,
      [
        'onPress',
        '() => void',
        'Optional action for the entire card. The web also accepts onClick. Give the card an accessible label.',
      ],
      ['disabled', 'boolean', 'Disable the card action.'],
    ],
  ),
  entry(
    'glass-group',
    'Glass group',
    'Surfaces',
    'alps',
    'Hold an album to join the glass. Pull away to separate the cards or tap to toggle a favorite.',
    'Put the group in a GlassScene. For a shared rim, give each card or button an action and use the default material. Each keeps its own tap area.',
    [
      ['label', 'string', 'Accessible name for the group.'],
      [
        'direction',
        'row | column',
        'Arrange the controls side by side or stack them. Defaults to row.',
      ],
      ['gap', 'number', 'Defaults to 8. A larger gap can keep the glass apart.'],
      ['children', 'ReactNode', 'Use two to eight enabled Card, Button or IconButton children.'],
    ],
  ),
  entry(
    'checkbox',
    'Checkbox',
    'Inputs',
    'alps',
    'Select an option in a form. Tap the box or its label.',
    'Use a separate checkbox for each option. Press Space to change the selection on the web.',
    [
      ...input,
      ['checked', 'boolean', 'The current selection.'],
      ['onChange', '(next: boolean) => void', 'Receives the next selection.'],
      ['accentColor', 'string', 'Fill color for the check mark background.'],
    ],
  ),
  entry(
    'dock',
    'Dock',
    'Navigation',
    'bloom',
    'Slide between shortcuts. A liquid dot follows your selection.',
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
    'Press the heart to join the glass. Each icon keeps its own action.',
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
    'A floating bar with a liquid selection that stretches between tabs.',
    'Connect onChange to the parent router and pass its current destination back as value.',
    choices,
  ),
  entry(
    'menu',
    'Menu',
    'Overlays',
    'dusk',
    'Choose a command or change the current selection.',
    "Use useOverlay('menu') for a menu button. Press the arrow keys to move between commands.",
    [
      ...overlay.slice(0, 4),
      [
        'actions',
        'Action[]',
        'Supply a label and onPress. Add an icon, checked, disabled or destructive as necessary.',
      ],
    ],
  ),
  entry(
    'popover',
    'Popover',
    'Overlays',
    'alps',
    'Inspect a detail or change an option at the source button.',
    'Keep the title short. Tap outside the panel or press Escape to close it.',
    overlay,
  ),
  entry(
    'alert',
    'Alert',
    'Overlays',
    'petal',
    'Ask for a decision before you remove an item.',
    'Name the action and explain its effect. Cancel retains the original item.',
    [
      ...overlay.slice(0, 4),
      ['message', 'string', 'Optional detail below the title.'],
      ['actions', 'Action[]', 'Supply a label and onPress. Set destructive for removal.'],
      ['cancelLabel', 'string', 'Text for the cancel button.'],
    ],
  ),
  entry(
    'dialog',
    'Dialog',
    'Overlays',
    'wave',
    'Open a centered dialog or a form that fills the phone below the status bar.',
    'Select Quick view to see the photo. Use Open dialog to edit the title or select Favorite. Select Done to save the changes.',
    [
      ...overlay,
      ['colorScheme', "'light' | 'dark'", 'Set a fixed appearance for custom form content.'],
      ['form', 'boolean', 'Use a form with a fixed header and a scroll area.'],
      [
        'onConfirm',
        '() => void',
        'Add a Done button to the form. Call close after you save the changes.',
      ],
    ],
  ),
  entry(
    'sheet',
    'Sheet',
    'Overlays',
    'surf',
    'Present contextual actions in a panel at the bottom of the screen.',
    'Drag the handle up to expand the sheet. Scroll through the photos. Drag the handle down to return to medium.',
    [
      ...overlay,
      [
        'colorScheme',
        "'light' | 'dark'",
        'Set a fixed appearance for custom content in an expandable sheet.',
      ],
      ['expandable', 'boolean', 'Enable medium and large heights.'],
      ['onConfirm', '() => void', 'Optional action for the Done button on an expandable sheet.'],
    ],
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
    'navigation-bar',
    'Navigation bar',
    'Navigation',
    'dusk',
    'Center the screen title between two sets of actions.',
    'Place the bar inside the top safe area. Use a short title and give each icon a label.',
    [
      ['title', 'string', 'Screen title.'],
      ['leading / trailing', 'ReactNode', 'An action or a toolbar at either end.'],
    ],
  ),
  entry(
    'toolbar',
    'Toolbar',
    'Actions',
    'petal',
    'Press an action to flex the glass. Close the toolbar to fold it into one button.',
    'Use a toolbar for actions on this screen. Use a tab bar for destinations.',
    [
      ['label', 'string', 'Accessible name of the group.'],
      ['children', 'ReactNode', 'Buttons or icon buttons.'],
      ['expanded', 'boolean', 'Set false to keep only the last action visible.'],
    ],
  ),
  entry(
    'stepper',
    'Stepper',
    'Inputs',
    'surf',
    'Increase or decrease a value by one step.',
    'Show the value next to the stepper. Use a slider for a large range.',
    [
      ...input,
      ['value', 'number', 'Current value.'],
      ['onChange', '(value: number) => void', 'Receives the next value.'],
      ['min / max / step', 'number', 'The default range is 0 to 100 in steps of 1.'],
    ],
  ),
  entry(
    'search-field',
    'Search field',
    'Inputs',
    'wave',
    'Enter a query or clear it with one tap.',
    'Filter the results in the parent component. Keep the label separate from the placeholder.',
    [
      ...input,
      ['value', 'string', 'Query text.'],
      ['onChange', '(text: string) => void', 'Receives the query on both platforms.'],
      ['placeholder', 'string', 'Hint for the empty field.'],
      ['clearLabel', 'string', 'Accessible name of the clear button.'],
    ],
  ),
  entry(
    'list-row',
    'List row',
    'Surfaces',
    'alps',
    'Combine a title, an optional description and an accessory in a card.',
    'Give the row an action or put a control at the end. Keep interactive controls separate from a row with an action.',
    [
      ['title / subtitle', 'string', 'Title and optional second line.'],
      ['leading / trailing', 'ReactNode', 'Optional content at each end.'],
      ['onClick / onPress', '() => void', 'Optional row action.'],
      ['disabled', 'boolean', 'Disable the row action.'],
    ],
  ),
  entry(
    'action-sheet',
    'Action sheet',
    'Overlays',
    'bloom',
    'Show actions at the source button. Without an anchor, the panel opens at the bottom.',
    'Use unique labels. The sheet requests dismissal before it calls the selected action.',
    [
      ...overlay.slice(0, 4),
      [
        'actions',
        'Action[]',
        'Each action has a label, an onPress callback and optional disabled and destructive flags.',
      ],
      ['cancelLabel', 'string', 'Text for the cancel button.'],
    ],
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
export const version = '1.13.0'
