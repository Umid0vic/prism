# Prism for React Native

This Expo SDK 55 app uses the public API of `@prism-glass/native` on iOS and Android.
The app uses local images and sample data. It requires no account.

## Start the demo

1. Install Node.js 22.14 or later.
2. Run these commands from the repository root.

```sh
npm ci
npm run mobile
```

3. Open the project in Expo Go for SDK 55.
4. For a device build, use the [native setup guide](../../docs/guide.md#start-here).

Metro uses port 8090. The start script compiles the library first.
After a change to a package, run `npm run libs` from the repository root.

## Explore the source

| Screen | Example |
| --- | --- |
| [App](src/App.tsx) | A single `GlassScene` supplies the background for the top bar, the selected screen, and the bottom tab bar. |
| [Timer](src/Timer.tsx) | The timer keeps a deadline across tab changes. Only the visible timer schedules updates. |
| [Controls](src/Examples.tsx) | The reminder form uses a stepper, a segmented control, a switch, and a slider. Preview shows a toast. |
| [Panels](src/Panels.tsx) | Press the heart or drag the zoom control. Open a menu, action sheet, alert, popover, sheet, or dialog from a button. |
| [Actions](src/Examples.tsx) | Search a list of places. Use the toolbar to open a sheet or a list of actions. |
| [Lens study and optics](src/OpticsPanel.tsx) | Compare blur and refraction on the same image. Adjust six optical parameters or change the background. |

To open a specific example in Expo Go, add `/--/controls`, `/--/timer`, `/--/actions`, `/--/panels`, or `/--/lens` to the Metro URL.
For example, use `exp://127.0.0.1:8090/--/controls` on a local iOS simulator.

## Use the controls in your app

Install the native modules and both package archives from the [installation guide](https://prism.osmans.app/docs).
Use a single scene for controls that share an image.
Place the bars inside the safe area.
Pass the callback from `useInvalidateGlass()` to `onScroll` and `onContentSizeChange` on the scroll view.

Use `material="regular"` behind text.
Use `material="clear"` for a lens over an image with sufficient contrast.
On supported iOS devices, `mode="system"` selects Apple’s glass.
The default mode uses Skia on both platforms.
The Skia shader samples the scene image. It cannot sample text or video above that image.

## Check the demo

Run the native UI tests from the repository root.

```sh
npm run libs
npm test -w apps/mobile
```

The tests use separate iOS and Android presets.
They use mock native views. Check the glass, touch response, and text size on your target devices.
