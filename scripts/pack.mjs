import { copyFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const destination = 'apps/web/public/packages'
const libraries = ['core', 'react', 'native']
mkdirSync(destination, { recursive: true })
copyFileSync('packages/react/src/glass.css', 'packages/react/dist/glass.css')
for (const name of libraries) {
  copyFileSync('LICENSE', join('packages', name, 'dist', 'LICENSE'))
}

// Use npm's own entry point on every platform, including Windows.
execFileSync(
  process.execPath,
  [
    process.env.npm_execpath,
    'pack',
    '--cache',
    'node_modules/.cache/prism',
    '--offline',
    '--silent',
    '--ignore-scripts',
    '--pack-destination',
    destination,
    ...libraries.map((name) => '--workspace=packages/' + name),
  ],
  { stdio: 'inherit' },
)
