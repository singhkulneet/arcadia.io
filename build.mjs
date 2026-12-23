// Builds games.html (one file, opens from disk) and docs/ (the same page plus what an iPhone needs to keep it offline).
import { build } from 'esbuild'
import { mkdir, readFile, writeFile, readdir, copyFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const dev = process.argv.includes('--dev')

/** The last commit that changed anything but built files, so a rebuild on its own doesn't make a new version. */
function version() {
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  const source = ['--', '.', ':!games.html', ':!docs']
  try {
    const [hash, date] = git('log', '-1', '--format=%h %cI', ...source).split(' ')
    const whole = git('rev-parse', '--is-shallow-repository') === 'false' // a shallow clone can't count
    const changed = git('status', '--porcelain', ...source) !== ''
    return { number: whole ? `${major}.${git('rev-list', '--count', 'HEAD', ...source)}` : `${major}.x`, hash: hash + (changed ? '+' : ''), date }
  } catch (e) { return { number: `${major}.x`, hash: 'no git', date: new Date().toISOString() } }
}
const major = JSON.parse(await readFile('package.json', 'utf8')).version.split('.')[0]

/** 'games:all' lists every game's info.js, each with a load() for the game itself, which runs nothing until it's played. */
const allGames = {
  name: 'games',
  setup(b) {
    b.onResolve({ filter: /^games:all$/ }, () => ({ path: 'all', namespace: 'games' }))
    b.onLoad({ filter: /.*/, namespace: 'games' }, async () => {
      const ids = (await readdir('src/games', { withFileTypes: true })).filter(d => d.isDirectory() && existsSync(`src/games/${d.name}/info.js`)).map(d => d.name)
        .filter(id => dev || id !== 'sandbox') // the reference game stays out of the real build
      const contents = ids.map((id, i) => `import g${i} from './${id}/info.js'`).join('\n') +
        `\nexport default [${ids.map((id, i) => `{ ...g${i}, load: () => import('./${id}/index.js').then(m => m.default) }`).join(',\n')}]`
      return { contents, resolveDir: process.cwd() + '/src/games' }
    })
  },
}

const common = {
  bundle: true, write: false, format: 'iife', target: ['safari16.4', 'chrome109'], legalComments: 'none',
  loader: { '.webp': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl', '.woff2': 'dataurl', '.mp3': 'dataurl', '.glsl': 'text', '.vert': 'text', '.frag': 'text' },
  minify: !dev, define: { __DEV__: String(dev), __VERSION__: JSON.stringify(version()) }, plugins: [allGames], logLevel: 'warning',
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
if (!dev) { await writeFile('docs/.nojekyll', ''); await copyFile('dist/games.html', 'games.html') }
console.log(`${dev ? 'dist/dev.html' : 'dist/games.html'}  ${(single.length / 1024).toFixed(0)} KB`)
