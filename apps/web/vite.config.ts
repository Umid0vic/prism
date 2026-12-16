import { defineConfig } from 'vite'
import ts from 'typescript'
export default defineConfig({
  plugins: [
    {
      name: 'prism-source-excerpts',
      enforce: 'pre',
      // Read the same TSX as the app before esbuild transforms it. No compiler
      // or filesystem access is needed in the browser or portable edition.
      transform(code, id) {
        if (!id.endsWith('.tsx?excerpts')) return
        const file = ts.createSourceFile(id, code, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX)
        const excerpts: Record<string, string> = {}
        for (const statement of file.statements) {
          if (ts.isFunctionDeclaration(statement) && statement.name)
            excerpts[statement.name.text] = statement.getText(file)
        }
        return { code: 'export default ' + JSON.stringify(excerpts), map: null }
      },
    },
  ],
  build: {
    rollupOptions: {
      onwarn(warning, warn) {
        // Keep React Server Component boundaries in published source. This SPA
        // is client-only, so Rollup can omit the directive from the demo.
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE' && warning.message.includes('use client')) return
        warn(warning)
      },
    },
  },
})
