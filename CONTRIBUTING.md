# Contributing to Prism

Use Node.js 22.14 or newer and npm. Run commands from the repository root.

1. Run `npm ci`. For web development and Hermes exports without native compilation, use `SKIP_SKIA_DOWNLOAD=1 npm ci`.
2. Run `npm run dev` for the docs and web demos or `npm run mobile` for Expo.
3. Run `npx playwright install chromium` once if Chromium is unavailable.
4. Run `npm run check` before opening a pull request.

The three packages build together. After editing a library, run `npm run libs` to refresh its JavaScript, declarations and downloadable archives.

## Review checklist

- Keep shared optical math in `packages/core`. Cover changes to both shader targets with pixel tests.
- For a new component, update the catalog, example generator and relevant platform tests. Check keyboard navigation, accessible labels, reduced motion and fallbacks.
- For visual changes, describe the scene, optical settings, browser or device, and include a screenshot or short recording when useful.
- Use synthetic demo data. Leave local credentials, build artifacts and unrelated files out of commits.

Report security issues privately to the maintainers. Avoid posting secrets or sensitive data in issues.
