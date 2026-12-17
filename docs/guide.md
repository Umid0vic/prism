# Prism developer guide

[Prism](../README.md) · [Package guide](#package-guide) · [Components](#components) · [Verification](#verification-and-release)

## Start here

Use Node 22.14+ or Node 24 and npm. Run these commands from the workspace root.

```sh
npm ci
npm run dev
```

Open the Vite URL on port 3000. To skip downloading Skia's native archives on a web-only or bundle-only machine, use `SKIP_SKIA_DOWNLOAD=1 npm ci`. For native compilation, use the normal installation so the Skia libraries are present.

```sh
npm run mobile
```

Metro uses port 8090. Use a matching Expo Go build with the included modules, or create a development build. To compile and launch locally after installing Android Studio and SDK 36, or Xcode and CocoaPods on macOS, run one of these after `npm run libs`.

```sh
cd apps/mobile
npx expo run:android --port 8090
npx expo run:ios --port 8090
```

Expo generates platform directories from app.json. They are intentionally excluded from source control. The checked-in workflow also provides manually triggered native debug builds on provisioned hosts.

## Developer site

The site uses `@prism-glass/react` for its navigation, actions, dialogs, mobile sheet, documentation tools and filters. On `/`, drag the prism across the mountain or move it with the arrow keys. Choose one of four scenes below the prism and use the sliders icon to tune the site’s glass. These settings carry over to the docs and catalog during client-side navigation. The gallery, Lens study and Playground each control their own material. Press Cmd+K or Ctrl+K to search.

Choose **Inspect** in the header, then select a highlighted control. Inspect reads function excerpts from the actual TSX at build time using the TypeScript parser in `apps/web/vite.config.ts`. For example, inspect Search, switch to **Dialog** to see how the search panel works, or **Site scene** to see the shared backdrop. Excerpts depend on the imports and styles in their source modules. Gallery tiles show minimal examples. Press Escape to cancel inspection.

| Path                  | Contents                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------- |
| `/lens`               | Drag a continuous lens across a sharp horizon. Isolate blur, refraction, reflections and foreground controls. |
| `/components`         | Filterable catalog of 28 live React examples                                                                  |
| `/docs`               | Installation instructions and local npm archives for both platforms                                           |
| `/docs/optics`        | Optical settings, defaults and fallbacks                                                                      |
| `/docs/accessibility` | Motion, contrast, keyboard and screen reader guidance                                                         |
| `/docs/button`        | Example component page. Choose a background, adjust the optics, then open Code and switch platforms.          |
| `/playground`         | Full-screen widgets and the optical playground                                                                |
| `/playground?compare` | Matched grid comparison with blur set to zero                                                                 |

The downloadable archives are built locally by `npm run libs`. No package registry publication is needed. The snippets show minimal usage with the selected optical values. Demo-specific iconography and layout live in `apps/web/src/demo.tsx` and `site.css`.

Run `npm run build:web` and serve `apps/web/dist` at the origin root with an index.html fallback for client routes. Run `npm run portable` for the self-contained HTML edition. It uses hash routes and embeds the assets, font and npm archives.

## Optical layers

The interactive study at `/lens` demonstrates the principles in Apple’s [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/?time=149) and its [discussion of adaptivity](https://developer.apple.com/videos/play/wwdc2025/219/?time=381). Prism uses an independent approximation. No video assets or Apple shader code are included.

1. **Shape and transmission.** In `packages/core/src/shader.ts`, a superelliptic fillet provides a continuous normal and antialiased coverage. A steepening shoulder bends a ray through a model interface with refractive index 1.49. Its projected displacement includes a tangential term, so a line curls around the ends of the lens. Central magnification stays independent.
2. **Scattering and tone.** The renderer filters along the ray at steep angles. A size-dependent blur softens the face. Adaptive contrast compresses bright areas under white content. Disable adaptation and set blur to zero for a clear lens with no background wash.
3. **Reflection and light.** A reversed scene sample, Fresnel term, directional light and touch response define the thin rim. The WebGL path uses a small luminance map for contact shadows. Native compositing remains under the app’s control.
4. **Foreground.** Text and controls render separately in React or React Native. Their glyphs stay crisp as the background moves. On the web, move the lens with a pointer or arrow keys. The study respects reduced motion. In the mobile app open Lens study and move the position slider across the horizon.

The neutral field is generated with `node scripts/horizon.mjs`. Its sharp transition is exactly halfway down the image. No curved features are baked into the background.

## See the pixel displacement

1. Open Playground. Pick the grid thumbnail and select **Compare**. On a narrow browser the sliders are behind the optics icon. Both sides use the same source crop.
2. Set blur, dispersion and specular to zero. Move refraction from zero to maximum. Watch the straight lines near the perimeter. The center stays registered.
3. Raise dispersion for separate red and blue rays. Move the pointer or touch a native card to steer the highlight. Toggle adaptive contrast to see local attenuation in bright areas.
4. Switch back to the landscape. Drag the web player across the sun and double-click its surface to recenter. The player synthesizes audio locally. Weather, messaging and reminder examples use demonstration data.

The web dock changes examples. **Components** opens a gallery with dialogs, a sheet, a toast and more controls. **View code** exports the current material settings for either library. The [React Native demo](../apps/mobile) includes a timer, reminder controls, a list of places, and a lens study.

## Package guide

| Workspace             | Purpose                                                                    |
| --------------------- | -------------------------------------------------------------------------- |
| `@prism-glass/core`   | Typed parameters, geometry, spring integration and GLSL ES 3 / SkSL source |
| `@prism-glass/react`  | DOM components, shared WebGL2 renderer and CSS                             |
| `@prism-glass/native` | React Native components, Skia runtime effects, Expo glass and blur         |
| `apps/web`            | Vite playground with five local backgrounds and a Web Audio player         |
| `apps/mobile`         | Expo playground for iOS and Android                                        |

The libraries are local npm workspaces. Build them before importing. If installing the packed tarballs into another project, install the core tarball alongside the platform tarball. For native consumers use Expo's dependency installer to match the SDK.

```sh
npx expo install @shopify/react-native-skia expo-glass-effect expo-blur @react-native-community/slider react-native-reanimated react-native-worklets react-native-gesture-handler react-native-safe-area-context
```

### React

```tsx
import { useState } from 'react'
import { GlassScene, Card, Slider, Button } from '@prism-glass/react'
import '@prism-glass/react/glass.css'

export function Example() {
  const [strength, setStrength] = useState(72)
  return (
    <GlassScene
      src="/dusk.png"
      optics={{ refraction: strength / 100 }}
      style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}
    >
      <Card radius={32} style={{ width: 300, padding: 28 }}>
        <Slider label="Refraction" value={strength} onChange={setStrength} />
        <Button onClick={() => setStrength(72)}>Reset</Button>
      </Card>
    </GlassScene>
  )
}
```

### React Native

```tsx
import { useState } from 'react'
import { GlassScene, Card, Button, Slider } from '@prism-glass/native'

export function Example() {
  const [strength, setStrength] = useState(72)
  return (
    <GlassScene
      source={require('./dusk.png')}
      optics={{ refraction: strength / 100 }}
      style={{ justifyContent: 'center', padding: 24 }}
    >
      <Card radius={32} style={{ padding: 28 }}>
        <Slider label="Refraction" value={strength} onChange={setStrength} />
        <Button onPress={() => setStrength(72)}>Reset</Button>
      </Card>
    </GlassScene>
  )
}
```

### Components

| Group      | Exports and usage                                                                                                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Surfaces   | `GlassScene`, `Glass`, `Card`, `GlassGroup`. Use `radius`, `optics`, `mode` and optional `sampleAt={[x,y]}` on individual surfaces. The sample is a top-left position in viewport coordinates on web and scene coordinates on native. |
| Actions    | `ButtonGroup`, `Button`, `IconButton`. Supply `aria-label` on web and `accessibilityLabel` on native for an icon-only action.                                                                                                     |
| Input      | `Checkbox`, `Slider`, `Switch`, `TextField`. The slider and switch accept a label and an `onChange` callback with the next value. The web switch uses `checked`, native uses `value`. Text fields accept platform input props. |
| Navigation | `SegmentedControl`, `TabBar`, `Dock`. Pass `label`, `value`, `onChange` and `items` with unique string values, labels and optional icons. Selection is controlled.                                                 |
| Overlays   | `Dialog`, `Sheet`, `Menu`, `Popover`, `Alert`, `ActionSheet`. See [Panels](#panels) for trigger and dismissal options.                                                        |
| Feedback   | `Badge`, `Progress` with a label and 0–1 value, `Toast` with optional `onDismiss` and duration in ms. Set duration to 0 for manual dismissal.                                                                      |

### Press and release

A button follows a held pointer or finger. A short tap on the web also moves the button.
A group moves adjacent buttons and keeps each hit area in place.
On the web, use the arrow keys, Home or End to move between controls.
In a tab bar, dock or segmented control, the same keys change the selection.

A card or button with one action accepts `onPress` on both platforms. Web `onClick` takes precedence if both are supplied.
Give the card an accessible name. For a card with separate controls, omit the card action.

### Connected cards

Open `/docs/glass-group` locally or **Panels** in Expo. Hold an album to bring the cards together.
The rim joins first at the middle of the facing edges. Pull away to split it.
Releasing over a neighbor never transfers the action. Each card keeps its original hit area.

Import `GlassGroup` and `Card` from the package for your platform. Place this example in a `GlassScene`.
The array controls the number of cards. Give each a stable key and keep its label visible.

```tsx
function Albums({ open }: { open: (name: string) => void }) {
  return (
    <GlassGroup label="Albums" direction="column">
      {['Tahoe', 'Big Sur'].map(name => (
        <Card key={name} onPress={() => open(name)} radius={24}
          style={{ width: 184, padding: 20 }}>
          <strong>{name}</strong>
        </Card>
      ))}
    </GlassGroup>
  )
}
```

For React Native, replace `<strong>` with `<Text style={{ color: 'white' }}>` from `react-native`.
Use `disabled` to prevent activation. On web, use Left and Right for a row or Up and Down for a column.
Home and End move to the first and last enabled actions. Space and Enter activate the focused card.

- Use two to eight direct, enabled `Card`, `Button` or `IconButton` children with one action each.
  The default row has an 8 point gap. Increasing `gap` makes it harder for the glass to meet.
  Set each corner radius with `radius`. The shape can differ across neighbors.
- For one shared rim, keep the default liquid material and configure optics on the scene.
  A custom sample, tilt, tint, material or optics on a child, a passive card, a disabled item,
  or a missing renderer uses separate surfaces. A passive card can hold its own independent buttons.
- Reduced motion keeps the group still. Reduced transparency uses opaque faces where supported.
  The group responds only to its own children. Separate groups never interact.

### Checkbox

Use [Checkbox](https://prism.osmans.app/docs/checkbox) for a form option.
The same code works in React and React Native.
Import `Checkbox` from the Prism package for the platform. Import `useState` from React.

```tsx
function DownloadOption() {
  const [offline, setOffline] = useState(false)
  return <Checkbox label="Keep offline" checked={offline} onChange={setOffline} />
}
```

The parent controls the value. The label and box form one target.
Use `disabled` to prevent changes. Use `accentColor` to set the fill color.
On the web, press Space to change the value.

### Button groups

Open the [icon example](https://prism.osmans.app/docs/icon-button). Press the heart.
The glass joins the bookmark. Drag left to separate the two buttons.
For the same example in Expo, select **Panels**.

Put the group directly in a `GlassScene`. Use two to eight enabled buttons with the default glass style.
The group uses one canvas for the glass. The icons and tap areas stay independent.

Set `gap={10}` for the icon example. The default gap is 12 logical units.
A larger gap can prevent contact.

The buttons use separate surfaces outside the scene or when the shader is unavailable.
A disabled button, a different material, or a custom web radius or optical configuration also keeps the surfaces separate.

Open the [button group example](https://prism.osmans.app/docs/button-group).
Press the center button and drag toward the plus sign.
Release the button. The glass returns to its initial position.

Use `ButtonGroup` for one horizontal row of separate controls.
Give the group a label. Put each `Button` or `IconButton` directly in the group.
Use `Toolbar` for one common glass surface.

```tsx
import { useState } from 'react'
import { ButtonGroup, Button, IconButton } from '@prism-glass/react'
import '@prism-glass/react/glass.css'

export function Zoom() {
  const [zoom, setZoom] = useState(100)
  return (
    <ButtonGroup label="Photo zoom">
      <IconButton aria-label="Reduce zoom" disabled={zoom <= 25}
        onClick={() => setZoom(zoom - 25)}>−</IconButton>
      <Button onClick={() => setZoom(100)}>{zoom}%</Button>
      <IconButton aria-label="Increase zoom" disabled={zoom >= 200}
        onClick={() => setZoom(zoom + 25)}>+</IconButton>
    </ButtonGroup>
  )
}
```

For React Native, select **Code** and **React Native** in the example.
The native code uses `onPress` and `accessibilityLabel`.
Both examples include the setup for an image scene.

The glass and the label move together. Each button keeps its original tap area.
A drag does not transfer the action to the next button.
On the web, use Tab to move focus. Press Space or Enter to activate a button.
The group disables motion when you select reduced motion.

### Panels

Use the same hook on both platforms. Import the components from the package for your platform.
Keep the panel in the tree to let the spring reverse when you close it.

```tsx
const menu = useOverlay('menu')
return (
  <>
    <Button {...menu.trigger}>Sort photos</Button>
    <Menu {...menu.panel} label="Sort photos" actions={actions} />
  </>
)
```

Use `useOverlay()` for an alert, popover, dialog, sheet, or action sheet.
Pass `overlay.close` to a custom Done button.
For an external state variable, supply `open`, `onClose`, and an optional `anchorRef` instead.
On the web, attach the ref to an HTML element. On native, attach it to a button or view.

A menu opens over its source. A popover or action sheet uses space above or below the source.
Without a source, an action sheet opens at the bottom.
An anchored action sheet omits the standard Cancel row. A custom cancel label adds the row.

An alert requires a decision or a system dismissal. A tap outside the alert does not close it.

On the web, use the arrow keys, Home, End, or the first letter of a menu item.
Press Escape to close the panel. Drag the sheet handle down to close a sheet.

The web panel tracks the visual viewport. The native panel uses a modal and a scroll view.
An image scene supplies the native panel texture. Without that texture, Prism uses the platform fallback.

See the [component review](coverage.md) for measurements and limits.
Open [Menu](https://prism.osmans.app/docs/menu), [Popover](https://prism.osmans.app/docs/popover), or [Alert](https://prism.osmans.app/docs/alert) for complete examples.

### Header appearance

An expandable sheet or a form uses the system appearance by default.
The list moves behind the header. The title and actions stay in position.
The header covers the list when you select Reduce Transparency on iOS or in a browser with this option.

Use the default colors for `ListRow` and `TextField`.
For custom web labels, inherit the text color.
For React Native labels, use `useColorScheme()` to select the text color.

If your sheet uses white text on a dark background, set `colorScheme="dark"` on the expandable `Sheet`.
Use `colorScheme="light"` for dark text on a light background.
The same options apply to `Dialog` with `form`.
The option does not change custom colors or the appearance of the rest of the app.

### Form dialogs

Use `form` on a `Dialog` to keep the title and actions above a long form.
Without this option, the dialog keeps its original size and position.

The form fills the available width on a phone. It stays in the center on larger screens.
On iOS, the system controls the form size, corners, and swipe gesture.
On Android and the web, the form uses the sheet gesture with one stop.

Pass `onConfirm` to add Done. The callback controls when the form closes.
Use a draft for changes that the user can discard.
This example uses React on the web.

```tsx
const editor = useOverlay()
const [title, save] = useState('Lake Tahoe')
const [draft, change] = useState(title)

return (
  <>
    <Button {...editor.trigger} onClick={() => {
      change(title)
      editor.trigger.onClick()
    }}>Edit title</Button>
    <Dialog {...editor.panel} form label="Photo details" onConfirm={() => {
      save(draft)
      editor.close()
    }}>
      <TextField aria-label="Photo title" value={draft}
        onChange={event => change(event.target.value)} />
    </Dialog>
  </>
)
```

For React Native, replace each `onClick` with `onPress`.
Use `accessibilityLabel` and `onChangeText={change}` on the field.
Give custom content enough contrast in both light and dark modes.

Open the [dialog example](https://prism.osmans.app/docs/dialog) or select **Panels** in Expo.
Select **Open dialog**. Change the title. Select **Done**.
Open the form again to check the title.
To discard a change, select **Close** or drag the title down.

### Expandable sheets

Use `expandable` to open a sheet at medium height. The same code works on both platforms.
The optional `onConfirm` callback adds a Done button. The callback controls when the sheet closes.
Without `expandable`, sheets keep their previous size and controls. Action sheets also keep their previous behavior.

```tsx
const photos = useOverlay()
return (
  <>
    <Button {...photos.trigger}>Open sheet</Button>
    <Sheet {...photos.panel} label="Photo details" expandable onConfirm={photos.close}>
      {Array.from({ length: 24 }, (_, i) =>
        <ListRow key={i} title={'Photo ' + (i + 1)} />)}
    </Sheet>
  </>
)
```

For Prism Native 1.8 or later, include these two peer dependencies in the host app.
Use Gesture Handler 2.30.x with Expo SDK 55.
The sheet supplies the gesture root and the safe area provider inside its modal.

```sh
npx expo install react-native-gesture-handler react-native-safe-area-context
```

Open the [sheet example](https://prism.osmans.app/docs/sheet) or select **Panels** in Expo.

1. Select **Open sheet**.
2. Drag the title or the list up to expand the sheet.
3. Scroll the list. The header stays in position.
4. Drag the title down to return to medium height.
5. Drag down again to close the sheet.

A gesture that starts within a list below its first row stays with that list until release.
At the first row, a new downward gesture moves the sheet.
A tap on the title changes the height. The native control also supports the increment and decrement actions.

On the web, move focus to the title. Press Up or End for large. Press Down or Home for medium.
Press Enter or Space to change the height. Press Escape to close the sheet.

### Selection and motion

Tap an item in a [segmented control](https://prism.osmans.app/docs/segmented-control), tab bar, or dock.
You can also slide across items and release to select one.
A drag previews the selection. Only a release over an enabled item calls `onChange`.
Hold a choice still to lift and light the lens. During a drag, nearby labels follow the lens
and the lens slows as it crosses each choice's center. Cancel to restore the previous selection.

Keep the group mounted when the value changes. Give each item a stable value.
Prism uses the current position and velocity when you change direction.
Prism disables the springs when you enable reduced motion.

To fold a [toolbar](https://prism.osmans.app/docs/toolbar), pass `expanded={false}`.
The last action stays visible. Use that action to open the toolbar again.
Omit `expanded` to keep all actions visible.
In the mobile demo, select **Actions** and use the close button beside **Places**.

For custom web navigation, call `useNavigationLens()` from `@prism-glass/react`.
Pass the returned ref to a `Glass` element beside the links in a positioned container.
Set `aria-current="page"` on the active link.
Position the lens absolutely with a left offset of zero, fixed vertical insets, and `pointer-events: none`.

### Bars, actions, and materials

Use `NavigationBar` at the top of a screen.
Pass a title and optional `leading` and `trailing` controls.
Group related buttons in a `Toolbar`.
Use `TabBar` for the main destinations at the bottom of the screen.

Use `ListRow` inside a card. Give the row an action or a separate control.
Use `SearchField` to filter the list. Its `onChange` callback receives a string on both platforms.
For exact increments, use `Stepper` with `min`, `max`, and `step`.
Use `accentColor` to change the active track of a slider or switch.

`Button` and `IconButton` accept four variants.
Use `glass` for a standard action, `prominent` for the primary action, and `plain` for an action in a group.
Reserve `destructive` for actions that remove data.
Give `ActionSheet` an array of actions with unique labels and an `onPress` callback for each action.
Use `onClose` to set `open` to false.

Use `material="regular"` for text and controls.
The `clear` material sets the shader blur to 1.5 and disables adaptive contrast.
Local `optics` values take precedence. System glass uses the iOS material.
The [Apple design guide](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass) describes the placement of these controls.

There is one optical plane per outer surface. Buttons embedded in that surface share the surrounding glass so the scene does not overwrite the parent's contents. Switches, sliders, inputs and indicators are foreground controls. Use the scene or a card to supply their refracted backdrop.

### Image detail

Prism 1.11 uses the same scene coordinates for the original image and each reduced image.
The rim can retain detail as the center becomes softer.
WebGL uses the mipmaps of the scene texture.

On native, the first liquid surface with blur above 1.5 requests three smaller images.
All liquid surfaces in the scene can share them. The largest reduced image has a limit of 512 pixels per side.
Prism releases the images when the source changes or the scene closes.
If allocation fails, the shader uses the original image alone.

No new props are necessary. Use the same image source throughout a drag.
See [reference checks](coverage.md) for the measurements and limits.

## Rendering and limits

- The custom path uses an explicit image that is centered and scaled to cover the scene. The renderer evaluates a rounded-rectangle signed distance, estimates the normal of a circular bevel, applies Snell's law at an index of 1.49 and adds the shallow convex face. It samples shifted image coordinates for each color channel. The filter becomes narrower near the rim. Specular intensity follows the light direction and distance. Adaptive contrast compresses bright regions beneath white text. Test text contrast against your actual content.
- The web renderer shares one WebGL2 program and framebuffer across scenes, with one texture per active scene. Pass `local` to fit a scene to its own container and unload its texture when it leaves the viewport. The default scene fits the viewport. It caps resolution at 2× and 2048 pixels per dimension, schedules geometry and pointer updates on animation frames, and restores after context loss. Use a same-origin or CORS-readable image. An unavailable context or unreadable image falls back to CSS blur and tint. If using a live DOM backdrop, omit GlassScene. Chromium then uses SVG displacement maps with separate color channels where available. Other engines fall back to platform backdrop blur or a dark fill.
- Native uses a Skia image shader in liquid mode with a decoded scene. Without a usable image shader it tries the iOS system effect when available, then Expo blur, then tint. Use `mode="system"` to prefer system glass over the shader. Native system glass controls its own optics. Android blur requires API 31+ and a BlurTargetView ref, supplied by the scene or via `blurTarget`. The native peers must be linked into the host binary.
- Both platforms support `mode="blur"` and `mode="solid"`. Reduced-motion preferences suppress elastic actions and light tracking. Reduced transparency on iOS and supported browsers selects opaque surfaces. The web dialog handles Escape. Provide accessible labels for controls.
- `refraction`, `dispersion`, and `specular` range from 0 to 1 with defaults 0.72, 0.24 and 0.8. `depth` adjusts the shoulder width and defaults to 0.62. `magnification` defaults to 0.08 and reaches 2× at 1 with full refraction. `blur` ranges from 0 to 32 logical pixels and defaults to 8. `adaptive` defaults to true. The two blur kernels are different, so a matching radius is a visual reference.
- An image-backed lens samples its registered image, including while moving. It cannot sample arbitrary siblings, video, text or another surface over that image. Pass a degree value to the web surface’s `tilt` prop for rotation-aware sampling. Keep ancestors and native surfaces axis-aligned. Call the function returned by `useInvalidateGlass()` after moving a parent via transforms. The web hook returns undefined outside a scene. Native scroll views should pass the callback to `onScroll`. The mobile example does this. Profile the number and size of simultaneous lenses on target devices.

## Verification and release

```sh
npx playwright install chromium
npm run check
npm run portable
npm pack --workspace packages/core --workspace packages/react --workspace packages/native
```

The test runner also accepts `CHROMIUM_PATH` or an existing /usr/bin/chromium. The checks run strict TypeScript, compile all 56 generated TSX examples, and run unit and CanvasKit raster tests, Jest with separate Android and iOS presets, Playwright and production builds. Native Jest tests mock the OS view managers and exercise UI state, gating and fallback logic. The Skia test executes the real shader in CanvasKit and samples pixels. Playwright checks actual WebGL pixels, interactions, SVG setup, keyboard dismissal and the no-WebGL layout.

The libraries emit ESM and declarations under packages/*/dist. The web build goes to apps/web/dist and the optional self-contained HTML to dist/Liquid-Glass.html. The Expo export in apps/mobile/dist contains Hermes bytecode and assets for both platforms. It needs a compatible native runtime. Native compilation, device performance, accessibility and appearance on iOS 26, earlier iOS and Android devices should be checked before release.

## Cloudflare deployment

The included Wrangler configuration publishes only the built web app as Worker static assets. It uses single-page navigation for deep links. Set a custom domain on a Cloudflare zone you manage and use a Worker name unique to your account.

```sh
npm run build:web
npx wrangler@4.174.0 deploy --dry-run
npx wrangler@4.174.0 deploy --domain prism.example.com
```

Replace the example host with your own. Authenticate with Wrangler or provide a scoped Cloudflare token through your deployment environment. Keep account identifiers and credentials outside the repository.

## License and credits

Prism is available under the [MIT license](../LICENSE). Third-party libraries, fonts and icons retain their respective licenses. See [third-party notices](../apps/web/public/THIRD_PARTY_NOTICES.txt).

The illustrations and photographic backgrounds were generated for this demo. The abstract backgrounds and grid are procedural.
