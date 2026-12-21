<h1 align="center">Prism</h1>
<p align="center">
  <strong>Liquid glass components for React and React Native</strong><br>
  <a href="https://prism.osmans.app">Live demo</a> ·
  <a href="https://prism.osmans.app/components">28 components</a> ·
  <a href="https://prism.osmans.app/docs">Documentation</a> ·
  <a href="https://prism.osmans.app/playground">Playground</a>
</p>

[![A glass Prism logo refracts a snow-covered mountain on the Prism website](docs/prism.jpg)](https://prism.osmans.app)

Press the heart in the [icon example](https://prism.osmans.app/docs/icon-button). The glass joins the bookmark.
Try the [button group](https://prism.osmans.app/docs/button-group). Hold the center button and drag toward a neighbor.

In the local demo, open **Components → Glass group**. Hold an album to draw the two cards together.
Drag away to separate them, or tap to toggle a favorite. Try the same gesture in **Panels** in the Expo app.

Drag the lens across the horizon in the [lens study](https://prism.osmans.app/lens).
Set blur to zero. The horizon still bends at the edge of the glass.

Prism uses the same optical model on the web, iOS, and Android.
WebGL 2 and Skia draw the glass. React and React Native draw text and controls above it, so they stay sharp.

## Try it locally

Use Node.js 22.14 or later and npm. For the web demo, skip the native Skia download.

```sh
git clone https://github.com/Umid0vic/prism.git
cd prism
SKIP_SKIA_DOWNLOAD=1 npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Select **Inspect**, then select a control to see its source code.

For iOS or Android, run `npm ci` without the skip flag. Then run `npm run mobile`.
Open the [React Native demo](apps/mobile) for a timer, a reminder form, a list of places, six panels, and a lens study.
See the [reference checks](docs/coverage.md) for visual differences and device limits.
Use the top bar to compare materials or adjust the optics.
See the [native setup instructions](docs/guide.md#start-here) for Expo and device builds.

## Add a glass card to React

In a React 19 project, install the **core** and **React** archives from the [installation page](https://prism.osmans.app/docs).
Copy [alps.webp](assets/alps.webp) to your public directory.

```tsx
import { Card, GlassScene } from '@prism-glass/react'
import '@prism-glass/react/glass.css'

export function Summit() {
  return (
    <GlassScene
      src="/alps.webp"
      optics={{ refraction: 0.72, blur: 4 }}
      style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}
    >
      <Card radius={32} style={{ padding: 32 }}>
        <strong>Mont Blanc</strong>
        <p>Chamonix, France</p>
      </Card>
    </GlassScene>
  )
}
```

The lens samples the image in `src`. Use a local image or a server that permits cross-origin access.
If WebGL 2 is unavailable, Prism uses CSS blur and tint.

## Connect cards and buttons

Inside a `GlassScene`, wrap related actions in a `GlassGroup`. Import `Card`, `Button` and `GlassGroup`
from the Prism package for your platform. The same `onPress` handler works on both.

```tsx
<GlassGroup label="Album actions">
  <Card radius={24} onPress={openAlbum} style={{ padding: 18 }}>
    <AlbumTitle />
  </Card>
  <Button onPress={saveAlbum}>Save</Button>
</GlassGroup>
```

Supply your own `AlbumTitle` with a readable label and your two handlers.
Use `direction="column"` to stack the actions. See [connected cards](docs/guide.md#connected-cards)
for the spacing, rendering limits, and keyboard behavior.

## Explore the source

| Package                                | What it does                                                                 |
| -------------------------------------- | ---------------------------------------------------------------------------- |
| [@prism-glass/core](packages/core)     | Defines the optics, geometry, spring motion, and shaders for both platforms. |
| [@prism-glass/react](packages/react)   | Provides DOM controls, a shared WebGL 2 renderer, and CSS styles.            |
| [@prism-glass/native](packages/native) | Provides React Native controls with Skia, iOS system glass, and Expo blur.   |

See the [React Native example](docs/guide.md#react-native), [component reference](docs/guide.md#components), and [platform limits](docs/guide.md#rendering-and-limits).

## Contribute

Read the [contribution guide](CONTRIBUTING.md). Install Chromium once, then run the checks before you submit a pull request.

```sh
npx playwright install chromium
npm run check
```

Prism uses the [MIT license](LICENSE). See the [third-party notices](apps/web/public/THIRD_PARTY_NOTICES.txt) for fonts and icons.

### Live backdrops in Prism 1.13

For a web control over text or a list, omit `GlassScene`. Use `Glass` in its default liquid mode.
Keep the parent transparent. Put the tint on `--pg-tint` and the opaque fallback color on `--pg-solid`.
If the lens ignores pointer input, put `data-pg-host=""` on the control that receives the input.

Chromium uses the measured size of each control for its displacement map.
The center softens detail. The curved edge keeps more detail and separates the three color channels.
Other browsers use backdrop blur where available. High contrast and reduced transparency select an opaque surface.

On Expo, place `Glass` behind the labels. Use `finish` for the rim and shadow.
Set `opacity` to control the tint. A value of 1 hides the backdrop.
Use `GlassMorph` for a toolbar that changes size. The same material and blur options apply to both controls.

- On supported iOS devices, `material="regular"` or `material="clear"` selects the Apple system effect.
- On Android, pass a reference to a separate `BlurTargetView` as `blurTarget`. Keep the lens outside that view.
- On Android 13 and later, rebuild the Expo app to include the Prism shader. It refracts only the blur layer.
- Android 12 and builds without the shader keep Expo blur. Older Android versions and controls without a target use a tint.
- The fallback blur defaults to 10 for clear glass and 18 for regular glass. Set `blur` to change it.

### Expo controls without Skia

Import `Glass`, `TabBar`, and `SegmentedControl` from `@prism-glass/native/expo`. Install `expo-blur`, `expo-glass-effect`, and `react-native-svg` with `npx expo install`. For the main entry point, also install the Skia, Reanimated, Worklets, Gesture Handler, and slider peers listed in the native package.

The Expo controls use the system glass or blur layer, the same drag handler as the Skia controls, and an SVG lens. The lens follows the measured bounds of each item. Set `itemStyle` to control the size. Use `renderItem` for custom labels and icons. The `highlighted` flag tracks the moving lens. The third argument, `crossing`, lets you increase contrast as the lens passes a label. The accessibility state tracks the committed value. A horizontal drag selects an item on release. Wrapped rows support taps.

```tsx
import { SegmentedControl } from '@prism-glass/native/expo'

<SegmentedControl
  items={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]}
  value={period}
  onChange={setPeriod}
  color="#142420"
  renderItem={(item, highlighted) => (
    <Text style={{ color: highlighted ? 'white' : '#142420' }}>{item.label}</Text>
  )}
/>
```

### Moving text highlights

On Expo, place one `TextHighlight` from `@prism-glass/native/expo` before the text in each row. Set `color` and `edge`. Pass the current word's measured rectangle as `box`. Keep the component mounted when the word changes. The rectangle uses physical coordinates from `onLayout`, including for right-to-left text.

On the web, call `useTextHighlight(currentWordRef)` from `@prism-glass/react`. Attach the returned ref to an empty, absolutely positioned element at the top left of the text container. Give the layer a background, set `pointer-events: none`, and hide it from screen readers. Both renderers keep the text stationary and respect reduced motion.
