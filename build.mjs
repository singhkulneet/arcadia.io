// Builds games.html (one file, opens from disk) and docs/ (the same page plus what an iPhone needs to keep it offline).
import { build } from 'esbuild'
import { mkdir, readFile, writeFile, readdir, copyFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const dev = process.argv.includes('--dev')

const pkg = JSON.parse(await readFile('package.json', 'utf8'))
const major = pkg.version.split('.')[0]

/**
 * The version and the change log, from the commits that changed anything but built files.
 * Leaving the rest out means a rebuild on its own doesn't make a new version.
 */
function history() {
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  const source = ['--', '.', ':!games.html', ':!docs']
  try {
    const log = git('log', '--no-merges', '--format=%h%x09%cI%x09%s', ...source).split('\n').map(l => l.split('\t'))
    const whole = git('rev-parse', '--is-shallow-repository') === 'false' // a shallow clone can't count
    const changed = git('status', '--porcelain', ...source) !== ''
    const changes = log.slice(0, 80).map(([hash, date, text], i) => [whole ? `${major}.${log.length - i}` : `${major}.x`, hash, date, text])
    const [number, hash, date] = changes[0]
    return { version: { number, hash: hash + (changed ? '+' : ''), date }, changes }
  } catch (e) { return { version: { number: `${major}.x`, hash: 'no git', date: new Date().toISOString() }, changes: [] } }
}
const { version, changes } = history()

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
  metafile: true, bundle: true, write: false, format: 'iife', target: ['safari16.4', 'chrome109'], legalComments: 'none',
  loader: { '.webp': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl', '.woff2': 'dataurl', '.mp3': 'dataurl', '.glsl': 'text', '.vert': 'text', '.frag': 'text' },
  minify: !dev, define: { __DEV__: String(dev), __VERSION__: JSON.stringify(version), __CHANGES__: JSON.stringify(changes), __HISTORY__: JSON.stringify(pkg.homepage ? pkg.homepage + '/commits/main' : '') }, plugins: [allGames], logLevel: 'warning',
}
const [js, css] = await Promise.all([
  build({ ...common, entryPoints: ['src/main.js'], sourcemap: dev ? 'inline' : false }),
  build({ ...common, entryPoints: ['src/shell/style.css'], format: undefined }),
])
const script = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')
const style = css.outputFiles[0].text
const template = await readFile('src/index.html', 'utf8')
// How much of the script each game takes. The airplane panel reads this from the stored copy to say which games it holds.
const sizes = {}
for (const [file, { bytesInOutput }] of Object.values(js.metafile.outputs).flatMap(o => Object.entries(o.inputs))) {
  const id = (/^src\/games\/([^/_][^/]*)\//.exec(file) || [])[1]
  if (id) sizes[id] = (sizes[id] || 0) + bytesInOutput
}
const gamesTag = `<meta name="arcadia-games" content="${Object.entries(sizes).map(x => x.join(':')).join(' ')}">`
const fill = (head, csp) => template.replace('%HEAD%', () => gamesTag + head).replace('%CSP%', () => csp).replace('%STYLE%', () => style).replace('%SCRIPT%', () => script)
// Only this exact script may run. If markup from a tampered save file ever reached the page, its code would be refused.
const scriptHash = `'sha256-${createHash('sha256').update(script).digest('base64')}'`
const csp = extra => `default-src 'none'; script-src ${scriptHash}; style-src 'unsafe-inline'; font-src data:; img-src data: blob: ${extra}; media-src data: blob:; connect-src https://api.github.com ${extra}; worker-src ${extra || "'none'"}; manifest-src ${extra || "'none'"}; base-uri 'none'; form-action 'none'`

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
