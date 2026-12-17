import { readFileSync } from 'node:fs'
import { build } from 'vite'
import ts from 'typescript'
import { resolve } from 'node:path'
import { strict as assert } from 'node:assert'

// Build virtual TSX files from the exact generators used in the docs.
const files = new Map()
async function load(path) {
  const result = await build({
    configFile: false,
    logLevel: 'error',
    build: { ssr: resolve(path), write: false },
  })
  const code = result.output.find((o) => o.type === 'chunk').code
  return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
}
const { example } = await load('apps/web/src/example.ts')
const { catalog } = await load('apps/web/src/catalog.ts')
for (const entry of catalog) {
  for (const platform of ['React', 'React Native']) {
    const source = example(entry.id, platform, entry.bg, {
      refraction: 0.8,
      adaptive: true,
      depth: 0.3,
    })
    files.set(resolve('tests/' + platform + entry.id + '.tsx'), source)
  }
}
assert.equal(files.size, 56)

const config = ts.parseJsonConfigFileContent(
  JSON.parse(readFileSync('tsconfig.json', 'utf8')),
  ts.sys,
  process.cwd(),
)
const options = { ...config.options, noEmit: true }
const host = ts.createCompilerHost(options)
const read = host.readFile.bind(host)
// TypeScript uses forward slashes even when Node resolves Windows paths.
host.readFile = (path) => files.get(resolve(path)) ?? read(path)
const program = ts.createProgram([...files.keys()], options, host)
const diagnostics = ts.getPreEmitDiagnostics(program)
if (diagnostics.length) throw Error(ts.formatDiagnosticsWithColorAndContext(diagnostics, host))
console.log('Verified ' + files.size + ' generated TypeScript examples')
