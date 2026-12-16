# Prism 1.5 reference checks

The reference app uses SwiftUI on an iOS 27 simulator at 402 × 874 points.
The app and its test captures stay outside this repository.
The Expo demo uses the same dusk image in a dark interface.
The SwiftUI reference uses the light appearance.
The comparison covers geometry and interaction. It does not establish an exact match.

## Evidence

- [Meet Liquid Glass at 5:07](https://developer.apple.com/videos/play/wwdc2025/219/?time=307) shows a corner menu.
  At 307.5 seconds the button is visible. At 308 seconds the menu expands. At 308.25 seconds the rows are clear.
  The second example at 315.5 seconds shows the top row near the curved edge.
  These times refer to video frames. They do not specify a spring constant.

- [Get to know the new design system](https://developer.apple.com/videos/play/wwdc2025/356/?time=376) describes the source of an action sheet.

- The local Xcode test selected Name in a SwiftUI menu. The Expo test opened all six panels and selected Name.
  The first Expo captures showed sharp labels behind the panels.
  The second run used the scene shader and a stronger tint. The labels behind the panels disappeared.

- One local Chromium run at 402 × 874 CSS pixels recorded 22 frames from the click to rest.
  The menu width went from 149 to 250 pixels and settled at 248 pixels after 352 ms.
  The canvas width stayed at 248 pixels after the first paint. This sample gives no device frame rate guarantee.

## Component review

Each row names a reference and an open difference or a check for a later release.
The controls outside the panel group received a visual or source review. They did not receive a motion trace in this release.

| Component | Reference | Current result and next check |
| --- | --- | --- |
| Menu | SwiftUI Menu and WWDC menu | The checkmark precedes the icon. Compare the optical distortion of the first row during expansion. |
| Alert | SwiftUI alert | Both widths are about 320 points on the simulator. Compare large text and the choice of color scheme. |
| Popover | SwiftUI popover | Both widths are about 290 points. Prism uses a separate pointer and a close button. Compare the pointer seam. |
| ActionSheet | SwiftUI confirmation dialog | The anchored panel is about 240 points wide. The original bottom layout remains available. Check a source near a side edge. |
| Sheet | SwiftUI medium and large detents | The medium sheet floats above the bottom edge. Prism supports drag dismissal. It lacks continuous expansion to a large detent. |
| Dialog | SwiftUI form sheet | Prism keeps a central dialog. The phone reference expands a form to almost full height. |
| GlassScene | SwiftUI image background | Prism samples a registered image. The system can sample live content. |
| Glass | Regular and clear system glass | Compare the local color and contrast of both materials on the horizon. |
| Card | Rounded glass group | Check the corner profile and the distance between child controls and the edge. |
| Button | Glass and prominent system buttons | Compare intrinsic width, height and press response for each size. |
| IconButton | Toolbar heart | Compare the circular rim and the hit area with a short label. |
| Toolbar | Glass effect container | Prism folds to one control. Compare spacing and the contour between adjacent buttons. |
| NavigationBar | Navigation stack | The reference supports a large title that contracts during scroll. Prism uses a fixed title. |
| TabBar | SwiftUI tab view | Compare the selected capsule, label color, badge position and bottom inset. |
| Dock | WWDC control group | Prism uses a separate dot. Check the transition to a group with fewer items. |
| SegmentedControl | Segmented picker | Compare the selected fill, dividers and drag reversal. |
| Switch | Toggle | Compare the thumb width and track at rest and during a press. |
| Slider | System slider | Compare the elongated thumb and track thickness on Android and the web. |
| Stepper | System stepper | Compare the separator, repeat interval and end stops. |
| TextField | Rounded text field | Compare the focus treatment and the clear affordance. |
| SearchField | Search in Places | The reference places search in the bottom bar. Prism uses an inline field. |
| ListRow | Places list | Compare row height, inset separators and accessory alignment. |
| Badge | Tab badge | Check the small count at the icon corner. Prism also supports standalone labels. |
| Progress | Linear progress view | Compare track thickness and color at the same value. |
| Toast | Status feedback | No direct SwiftUI toast in the reference. Check announcement order and timeout with a screen reader. |

## Limits

The simulator does not establish performance on hardware.
The Android checks use the Jest preset and a Hermes export. No Android device was available for visual checks.
VoiceOver, TalkBack, iPad placement and the iOS 26 runtime still need device checks.
