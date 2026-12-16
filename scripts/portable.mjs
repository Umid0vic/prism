import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'

const directory = 'apps/web/dist'
const read = (path) => readFileSync(directory + path, 'utf8')
function inline(text) {
  return text.replace(/\/assets\/[\w.-]+\.(png|webp|woff2)/g, (path, ext) => {
    const mime = ext === 'woff2' ? 'font/woff2' : 'image/' + ext
    return 'data:' + mime + ';base64,' + readFileSync(directory + path).toString('base64')
  })
}
const archives = Object.fromEntries(
  readdirSync(directory + '/packages')
    .filter((name) => name.endsWith('.tgz'))
    .map((name) => [
      name,
      'data:application/gzip;base64,' +
        readFileSync(directory + '/packages/' + name).toString('base64'),
    ]),
)
const html = inline(read('/index.html'))
  .replace(
    '/prism.svg',
    'data:image/svg+xml;base64,' + readFileSync(directory + '/prism.svg').toString('base64'),
  )
  .replace('<html ', '<html data-portable ')
  .replace('<head>', '<head><script>window.prismArchives=' + JSON.stringify(archives) + '</script>')
  .replace(
    /<link rel="stylesheet"[^>]+href="([^"]+)">/,
    (_, path) => '<style>' + inline(read(path)) + '</style>',
  )
  .replace(
    /<script type="module"[^>]+src="([^"]+)"><\/script>/,
    (_, path) =>
      '<script type="module">' + inline(read(path)).replaceAll('</script', '<\\/script') + '</script>',
  )
if (html.includes('/assets/') || !html.includes('<style>') || !html.includes('<script type="module">'))
  throw Error('Unexpected Vite output')
mkdirSync('dist', { recursive: true })
const notices = readFileSync('apps/web/public/THIRD_PARTY_NOTICES.txt', 'utf8')
writeFileSync('dist/Liquid-Glass.html', html + '\n<!--\n' + notices.replaceAll('--', '- -') + '\n-->')
