// Builds dist/games.html (one file, opens from disk) and docs/ (the same page plus what an iPhone needs to keep it offline).
import { build } from 'esbuild'
import { mkdir, readFile, writeFile, readdir, copyFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const dev = process.argv.includes('--dev')
const common = {
  bundle: true, write: false, format: 'iife', target: ['safari16.4', 'chrome109'], legalComments: 'none',
  loader: { '.webp': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl', '.woff2': 'dataurl', '.mp3': 'dataurl', '.glsl': 'text', '.vert': 'text', '.frag': 'text' },
  minify: !dev, define: { __DEV__: String(dev) }, logLevel: 'warning',
}
const [js, css] = await Promise.all([
  build({ ...common, entryPoints: ['src/main.js'], sourcemap: dev ? 'inline' : false }),
  build({ ...common, entryPoints: ['src/shell/style.css'], format: undefined }),
])
const script = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')
const style = css.outputFiles[0].text
const template = await readFile('src/index.html', 'utf8')
const fill = (head, csp) => template.replace('%HEAD%', () => head).replace('%CSP%', () => csp).replace('%STYLE%', () => style).replace('%SCRIPT%', () => script)
const csp = extra => `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob: ${extra}; media-src data: blob:; connect-src https://api.github.com ${extra}; worker-src ${extra || "'none'"}; manifest-src ${extra || "'none'"}; base-uri 'none'; form-action 'none'`

await mkdir('dist', { recursive: true })
const single = fill('', csp(''))
await writeFile(dev ? 'dist/dev.html' : 'dist/games.html', single)

// The dev build writes its site next to dev.html, so it can never be published by accident.
const site = dev ? 'dist/site' : 'docs'
await mkdir(site, { recursive: true })
const head = `<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-180.png"><link rel="icon" href="icon-192.png">`
const page = fill(head, csp("'self'"))
await writeFile(`${site}/index.html`, page)
const files = await readdir('static')
const hash = createHash('sha256').update(page)
for (const f of files) {
  hash.update(await readFile(`static/${f}`))
  if (f !== 'sw.js') await copyFile(`static/${f}`, `${site}/${f}`)
}
const sw = (await readFile('static/sw.js', 'utf8')).replace('%VERSION%', hash.digest('hex').slice(0, 12)).replace('%FILES%', JSON.stringify(['./', ...files.filter(f => f !== 'sw.js').map(f => './' + f)]))
await writeFile(`${site}/sw.js`, sw)
if (!dev) { await writeFile('docs/.nojekyll', ''); await copyFile('dist/games.html', 'docs/games.html') }
console.log(`${dev ? 'dist/dev.html' : 'dist/games.html'}  ${(single.length / 1024).toFixed(0)} KB`)
