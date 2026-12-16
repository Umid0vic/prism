# Prism 1.12 interaction review

The review covers the 26 components in 1.11 and the new Checkbox.
The comparison uses [the liquid-glass source](https://github.com/bilalgursen/liquid-glass/tree/eb79ea775ff7f099145a2731c4468dc756337fbf) and the local SwiftUI app.
Prism uses its own motion code. The comparison covers behavior and geometry. It does not establish an exact match.

## Component decisions

| Prism components | Reference or design question | Result in 1.12 |
| --- | --- | --- |
| Button, IconButton | [Button](https://liquidglass.onemorethink.dev/docs/button) follows the pointer. | Standalone glass buttons move toward the contact. A quick web tap starts a spring even if release precedes the first frame. |
| ButtonGroup | The reference groups actions in one bar. | Separate targets retain the shared rim. A quick web tap also moves the adjacent faces. Arrow keys move focus. |
| Card | The reference card can contain independent controls. | Only a card with its own action moves on contact. Enter and Space activate that card on the web. |
| Menu | [Menu](https://liquidglass.onemorethink.dev/docs/menu) separates position from size. | The panel travels toward its final position. Width increases before height. The rows appear in sequence. |
| Popover, ActionSheet | The reference expands a popup from its source. | The panel uses the trigger bounds. An action sheet without a trigger retains its bottom position. |
| Alert, Dialog | [Dialog](https://liquidglass.onemorethink.dev/docs/dialog) grows near the center. | The alert rises 12 points. The standard dialog rises 22 points. Both close faster than they open. Form dialogs keep their own motion. |
| Sheet | Compare the SwiftUI medium height and list positions. | The gap below the header decreases by four points. Only the photo example uses the new 52 point rows. |
| TabBar, SegmentedControl, Dock | The reference moves a lens between options. | Keep the drag preview and release behavior. Arrow keys now select an option on the web. Direction follows the text. |
| Toolbar, NavigationBar, Stepper | Check how adjacent controls react to a press. | Inset buttons give short press feedback. The web toolbar also supports arrow keys. The title stays fixed and the stepper retains its limits. |
| Switch | The reference thumb follows a drag. | Drag the web thumb and release to commit. The Android thumb follows the finger without a React update per move. The iOS switch remains native. |
| Slider | The reference thumb stretches along the track. | The Android thumb now grows more along its horizontal axis. Web and iOS retain their current controls. |
| TextField, SearchField | The reference responds to focus and offers a clear action. | The web focus ring changes gradually. The clear action keeps focus in the search field. |
| ListRow | Compare label stability during a press. | Action rows compress on contact. Static rows stay still. |
| Toast | The reference moves the whole message. | The native glass moves with its text. The web entrance preserves the horizontal position of a centered message. |
| Progress, Badge | Check movement of status information. | Keep the progress transition and the static badge. Short counts need no continuous motion. |
| Glass, GlassScene | The reference can sample page content. | Prism keeps a common image per scene. Web cards and switch thumbs reuse their canvas size during contact. |
| Checkbox | The reference includes a separate form choice. | Both libraries expose the same controlled value, label, action, color and disabled state. |

## Menu motion

The Chromium test used a 402 × 874 CSS pixel viewport and the dusk scene.
An early version exposed 11.4 pixels of the button below the menu at 96 ms.
The new motion keeps the bottom edge at y = 569.9 pixels in all three samples.

| Test clock | Menu width | Menu height | Canvas width |
| --- | ---: | ---: | ---: |
| 64 ms | 199 px | 79 px | 248 px |
| 96 ms | 229 px | 109 px | 248 px |
| 512 ms | 248 px | 144 px | 248 px |

The test clock controls the animation. These numbers give no device frame rate.
The browser test checks the order of the rows, the position of the edge and the width when the menu reverses.

## Simulator measurements

The local SwiftUI and Expo Go captures use the same dusk image in dark mode on the iOS 27 simulator at 402 × 874 points.
The first six separators in the medium sheet span 566.7 to 826 points in SwiftUI.
They span 567 to 827 points in Prism. Each position differs by one point or less.

The center of the Photo 5 label is at 853.3 points in Prism and 853 points in SwiftUI.
The title field retains the mean luma change of 0.17 from 1.11. The method is below.

## Further work

Checkbox is the first addition from this review.
The reference also includes a separate Select, a dropdown menu, an async action button, Slide to Confirm, Accordion and Date Reel.
The source also contains a carousel, a counter and a page transition.
Prism still lacks nested menu commands, a toast queue, swipe dismissal and search results inside the field component.
A Select can reuse the menu geometry and keyboard controls. A confirmation slider needs a separate accessible action.

# Prism 1.11 reference checks

## Color and detail through the sheet

The local SwiftUI and Expo Go apps use the same dusk image.
The iOS 27 simulator used a 402 × 874 point display and three pixels per point.
In the dark appearance, the lake left horizontal bands behind the title field in Prism 1.10.
Prism 1.11 shows a more gradual change of color. The tint opacity at medium height decreased from 52 to 32 percent.

| Dark sheet at medium height | Mean absolute change per point | Luma range | Mean RGB |
| --- | ---: | ---: | --- |
| SwiftUI | 0.14 | 1.76 | 108, 81, 124 |
| Expo 1.10 | 1.32 | 12.91 | 86, 66, 96 |
| Expo 1.11 | 0.17 | 5.55 | 101, 74, 118 |

The sample covers the title field between x = 160 inclusive and x = 290 exclusive.
Each strip starts at an integer point and covers three pixel rows.
The luma formula is 0.2126 R + 0.7152 G + 0.0722 B on a scale from 0 to 255.
The range uses strip means from y = 529 through 563.
The change compares each strip from 530 through 563 with the previous strip.

In light mode, the same region had a mean luma of 162 in Expo and 165 in SwiftUI.
The SwiftUI rows show more yellow at the left edge.
The SwiftUI separators run from y = 566.7 to 826 points across six positions.
The Expo separators run from 573 to 843 points. Photo 5 remains visible in SwiftUI only.

Both Expo runs covered the pull to large height, list scroll, return to medium and dismissal.
The image fades as the panel rises. At the end of the 262 point pull, the fill covers the image.

### Shader checks

The comparison used ten local backgrounds, a 386 × 451 point sheet and an 80 × 44 point control.
The sheet used blur 20. The control used 0, 1.5 and 8.
These values show the mean absolute luma difference between adjacent pixels along both axes before the tint.
The sample excludes the outer 14 pixels. The scale runs from 0 to 255.

| Scene | CanvasKit 1.10 | CanvasKit 1.11 | Chromium WebGL 1.10 | Chromium WebGL 1.11 |
| --- | ---: | ---: | ---: | ---: |
| Dusk | 0.87 | 0.21 | 0.30 | 0.24 |
| Grid | 6.84 | 0.09 | 0.88 | 0.45 |
| Horizon | 0.05 | 0.07 | 0.05 | 0.07 |

The horizon has one sharp boundary. A lower value alone does not establish a better result.
The pixel tests use separate color channels for repeated bands and a fixed horizon.
With refraction off, the horizon stays in position as the top of the panel moves 16 points.
The tests also check the color on each side and the contrast at low and zero blur.

### Cost

The three reduced dusk images use 517,328 bytes of RGBA data per scene.
This excludes the original image, temporary buffers and any GPU copies.

A temporary Expo probe measured 34.86 ms for the first request.
Eight repeats on the same image took 4.78 to 9.91 ms each.
The first request can include image decode. Prism reuses the result until the source changes or the scene closes.

In one CanvasKit CPU run, the median time per dusk sheet draw decreased from 2,402 to 2,155 ms.
The small control at blur 8 took 63 and 60 ms respectively.
At blur 0 it took 35 and 37 ms. Each median covers five draws after one warm-up.
These software raster times do not measure the GPU or predict device performance.

The Android checks used Jest and a Hermes export. No Android device was available.

## Prism 1.10 header appearance

The SwiftUI reference and the two demos use a title field, a Favorite switch and 24 photo labels.
The local iOS 27 simulator uses a 402 × 874 point display.
The tests captured the panels at rest, after two list gestures and after a return to the first row.
The sheet tests also covered a 262 point pull from medium height and a return from large height.

In SwiftUI, Photo 2 remains faintly visible behind Close after the first list gesture.
Prism 1.9 cut the label off at the header boundary.
Prism 1.10 keeps the list under the actions on both panels.
The same gesture can stop at a different row because the list retains momentum.

The browser uses a two pixel backdrop blur on the header.
On supported iOS versions, Prism uses clear system glass under a gradient.
Android and earlier iOS versions use the gradient alone.
The native labels under the controls remain sharper than in SwiftUI.
The sheet corners and the amount of color from the scene also differ.

On the simulator, the Expo sheet changed from dark to light with Photo 9 under the header.
The Expo form changed from light to dark at the same row.
Both lists kept their positions. The form reopened without the header tint.

The dark Expo sheet at medium height shows horizontal bands from the lake behind the title field.
The SwiftUI reference shows a smooth color change there.

Each strip was one point high. The comparison used the mean luma from x = 160 to 290 points.
The sample used y = 530 through 563 points. The mean absolute change per point was 1.32 in Expo and 0.14 in SwiftUI.
The scale runs from 0 to 255. This sample covers one scene.

The iOS tests covered text input and rotation. The simulator did not show a software keyboard.
The Expo Go tool button can cover a header action.

The native tests use mocks for accessibility preferences. They do not measure screen reader behavior.
The Android checks use Jest and a Hermes export. No Android device was available.

### Browser measurements

One local Chromium run used a 402 × 874 pixel viewport.
The script sent 20 wheel events of 20 pixels each. The two headers stayed in position.

| Panel | List travel | Browser task time | WebGL draws | Scene image bounds reads |
| --- | ---: | ---: | ---: | ---: |
| Large sheet | 400 px | 21.0 ms | 0 | 0 |
| Form | 400 px | 18.5 ms | 0 | 0 |

The script reads the change in the Chromium `TaskDuration` counter across the entire scroll and a 250 ms pause.
This includes other browser tasks. It excludes GPU and display time.
Each subsequent idle second had zero animation callbacks and zero draws.
These samples do not predict device frame rates.

Use `node scripts/interaction.mjs https://prism.osmans.app` to repeat the checks.

## Prism 1.9 form dialogs

The local SwiftUI reference uses a form sheet with an inline title, two actions and 26 rows.
The Expo and web demos use the same title, field, switch and 24 photo labels.
The demos keep a draft until the user selects Done.

The iOS 27 simulator used a 402 × 874 point screen.
The test measured the top edge at the center of each dark form in screenshots at 3× scale.

| Position | SwiftUI | Expo Go |
| --- | ---: | ---: |
| At rest | 62 pt | 62 pt |
| During a 170 pt pull | 222 pt | 222 pt |
| After release | 62 pt | 62 pt |
| Center of Close at rest | 100 pt | 99 pt |

Both forms returned after a two second hold. A 580 point drag on the title closed both forms after a list scroll.
Both apps accepted text and kept the header in view after rotation.
The simulator reported a keyboard, but the screenshots show no software keyboard.

The dark forms use the same center color, `#1c1c1e`.
The SwiftUI header revealed blurred text from the list. The Prism 1.9 header hid that text.
In portrait, the Expo Go tool button intercepted taps on Done.
The test selected Done in landscape and opened the form again in portrait.
The title kept the new value, Lake Tahoe Park.

The browser checks cover keyboard focus, a shorter viewport, light and dark modes, touch scroll, cancellation and a second drag during the return.
The web and Android forms use a 10 unit threshold for a touch from rest.
The browser follows a mouse drag immediately.

### Browser measurements

One local Chromium run used a 402 × 874 viewport without safe area insets.
A 170 pixel drag moved the form 160 pixels with touch and 170 pixels with the mouse.
The top edge returned to 12 pixels.

The script recorded 45 frames with callbacks for touch and 58 for the mouse.
Both runs recorded zero WebGL draws and a 95th percentile of 0.1 ms for callbacks per frame.
One second at rest had zero callbacks and zero draws.

These times exclude input handlers outside the animation callbacks, later browser work, GPU time and display time.
They do not give a frame rate on a device.
Use `node scripts/interaction.mjs https://prism.osmans.app` for the live site.

## Prism 1.8 expandable sheets

The local SwiftUI editor uses medium and large detents and a zoom transition from the source button.
On the iOS 27 simulator at 402 × 874 points, the medium sheet starts near y = 415.
The large sheet starts near y = 63. The side margins decrease from about 8 points to zero.

The [WWDC sheet sequence](https://developer.apple.com/videos/play/wwdc2025/356/?time=483) shows a flower behind the sheet.
From 8:03 to 8:10, the sheet grows and the stem fades from view.
The [source diagram](https://developer.apple.com/videos/play/wwdc2025/356/?time=432) shows the relationship between a control and an action sheet.
Prism uses the source rectangle for the zoom and increases opacity as the sheet rises.

The SwiftUI and Expo tests held a 262 point pull for three seconds.
Both sheets reached large after release. The next drag moved the list below the header.
A 235 point pull on the grip returned both sheets to medium. A final downward drag closed them.
The SwiftUI title also permitted direct dismissal from large in a separate test.

The Prism 1.8 Expo app used a dark surface. The reference used a light surface.
The row heights, corner curves and source transitions still differ.
The Expo Go tool button covered part of Done at large height.

The simulator accepted text input without a visible software keyboard.
The Chromium test covered a shorter viewport, touch, keyboard control, cancellation and a second drag during a spring.

### Measurements

One temporary Expo probe recorded 115 evaluations of the sheet geometry function through the return to medium.
The median was 0.003 ms. The 95th percentile was 0.006 ms.
One second during list scroll had zero geometry updates. The probe excludes layout, shader work and display time.

The Chromium viewport was 402 × 874 CSS pixels. The top positions were 415.14, 153.14 and 12 pixels for medium, pull and large.
This viewport had no top safe area. The sheet uses the safe area on devices with a larger inset.

The first local run used a variable canvas size. The second used 256 × 384 pixels for the glass during motion.
The text kept its full resolution. The 95th percentile of callback time per frame went from 26.9 to 10.3 ms.

The median went from 0.1 to 7.3 ms. The two runs had different numbers of frames and concurrent loads.
Both idle seconds had zero callbacks and zero draws. These single runs do not establish device performance.

Run `node scripts/interaction.mjs https://prism.osmans.app` to repeat the browser checks.

## Prism 1.7 glass between buttons

The SwiftUI reference uses a glass effect container with a 12 point interaction distance.
The four buttons have 10 point gaps. The Expo example uses the same dimensions and gaps.
The heart measures 60.7 × 48 points. The bookmark measures 57.3 × 50.7 points.

On the iOS 27 simulator, a three second press joined the heart and bookmark in both apps.
The glass separated after release. The icons kept separate actions.
The test also moved the touch 22 points to the right, then repeated the gesture with a 140 point drag.

The last release occurred outside the button. The Expo heart kept its previous state.
The Jest and Chromium tests also sent explicit cancel events.

The image positions, color schemes and icons differ. The SwiftUI heart stays closer to its original center during the pull.
Prism moves the adjacent button farther and shows a brighter rim.

The [WWDC example at 5:03](https://developer.apple.com/videos/play/wwdc2025/219/?time=303) shows separate controls of different widths.
The local SwiftUI test supplies the evidence for the narrow connection.

### Measurements

One local Chromium run used the same script and viewport as the 1.6 production run.
A 64 pixel drag moved the three centers by −2.5, +10.0 and +10.7 pixels.
The center width increased from 82.8 to 102.5 pixels. All three centers returned to their initial positions.
The row used one canvas. Both idle checks recorded zero callbacks and zero draws in one second.

| Callback time per frame | 1.6 production | 1.7 development |
| --- | ---: | ---: |
| Favorite, median | 3.0 ms | 2.6 ms |
| Favorite, 95th percentile | 3.7 ms | 3.3 ms |
| Zoom group, median | 6.0 ms | 4.1 ms |
| Zoom group, 95th percentile | 7.9 ms | 6.4 ms |

A temporary timer in Expo Go measured the worklet that prepares shader parameters for the four icons.
Across 300 updates, the median was 0.017 ms. The 95th percentile was 0.034 ms.
The maximum heart width was 75.4 points during the first press and 78.6 points across all gestures.

One second at rest during the hold had zero parameter updates.
These times exclude the GPU and display. The results do not predict frame rates on hardware.

## Prism 1.6 button group

[Meet Liquid Glass at 4:14](https://developer.apple.com/videos/play/wwdc2025/219/?time=254) shows a raised lens over a green track.
[At 5:03](https://developer.apple.com/videos/play/wwdc2025/219/?time=303), two circular buttons sit beside a wider Done button.
The [Liquid Glass UI demo](https://liquidglass.onemorethink.dev/docs/button) shows a directional pull.
Prism uses its own response curve. The distance between the nearest edges controls how far each neighbor moves.

The local Xcode test held the SwiftUI heart for three seconds on an iOS 27 simulator.
The heart grew until its edge joined the bookmark.
The SwiftUI heart frame was about 61 by 48 points before contact.

The Expo plus button was 44 by 44 points.
The Expo test increased the zoom to 125 percent and dragged the center button 66 points to the right.
The plus sign moved to the right. The glass faces stayed separate.
The two tests used different controls. They do not prove an exact match.

Prism uses the initial layout for hit tests.
The native animation uses shared values for motion and light.
The native image sample moves with the face during a drag. The web renderer updates the sample from the screen position.
The native test gives no hardware frame time.

## Web measurements

Run `node scripts/interaction.mjs https://prism.osmans.app` from the repository root.
The script uses Chromium at 1280 by 800 pixels. It moves the mouse 60 times across Favorite.
It adds the duration of all animation frame callbacks for each frame.
The times include JavaScript and synchronous browser work. They exclude later GPU and display work.

| Measurement | 1.5 production | 1.6 local development |
| --- | ---: | ---: |
| Window pointer move registrations | 26 | 1 |
| Scene image bounds reads | 2,332 | 104 |
| WebGL draw calls | 832 | 104 |
| Median callback time per frame | 12.7 ms | 2.9 ms |
| 95th percentile | 17.1 ms | 4.7 ms |
| Frames with callbacks in one idle second | 0 | 0 |

These are single runs with different builds and catalog layouts.
They measure Prism only. They do not establish a speed advantage over another library.

In the local group test, a 64 pixel drag moved the three centers by −3.1, +10.0 and +12.1 pixels.
The center width increased from 82.8 to 92.3 pixels. All three faces returned to their initial positions.
The median callback time was 7.6 ms. The 95th percentile was 11.4 ms.
The next idle second had no callbacks or draw calls.

Three rapid visits to the 1.5 catalog with the Overlays filter produced five WebGL image upload warnings.
The local 1.6 run produced none.
The renderer waits for image decode and discards stale results after a preview leaves the page.

## Earlier panel checks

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
The controls outside the panel group received a visual or source review. The 1.6 group test adds a motion trace for buttons.

| Component | Reference | Current result and next check |
| --- | --- | --- |
| Menu | SwiftUI Menu and WWDC menu | The checkmark precedes the icon. Compare the optical distortion of the first row during expansion. |
| Alert | SwiftUI alert | Both widths are about 320 points on the simulator. Compare large text and the choice of color scheme. |
| Popover | SwiftUI popover | Both widths are about 290 points. Prism uses a separate pointer and a close button. Compare the pointer seam. |
| ActionSheet | SwiftUI confirmation dialog | The anchored panel is about 240 points wide. The original bottom layout remains available. Check a source near a side edge. |
| Sheet | SwiftUI medium and large detents | The expandable sheet supports both heights and appearances. The row positions differ at medium height. |
| Dialog | SwiftUI form sheet | The list passes under the header. Check the header actions at large text sizes. |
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
