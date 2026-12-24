// npm run ship: puts your committed work on main together with fresh builds of games.html and docs/.
// Several people push here, and built files can't be merged, so they are always rebuilt on top of the latest main.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const fetchMain = () => git('fetch', 'origin', '+refs/heads/main:refs/remotes/origin/main')
const BUILT = ['games.html', 'docs']

git('checkout', '--', ...BUILT)
if (git('status', '--porcelain')) { console.error('Commit your source changes first (not games.html or docs/).'); process.exit(1) }
git('config', 'core.hooksPath', '.githooks') // checks for secrets before every push
if (git('rev-parse', '--is-shallow-repository') === 'true') git('fetch', '--unshallow', 'origin') // the version number counts commits
fetchMain()
if (git('log', 'origin/main..HEAD', '--format=%h', '--', ...BUILT)) { console.error('An unpushed commit of yours contains games.html or docs/. Take them out of it first.'); process.exit(1) }

// The quality gate: every game an outgoing change touches is played at phone and computer sizes first. A failure stops the release.
git('rebase', 'origin/main')
const changed = git('diff', '--name-only', 'origin/main', 'HEAD').split('\n').filter(Boolean)
const shared = changed.some(f => /^src\/(core|shell|main\.js|index\.html)|^src\/games\/(_|arcade-kit\/)|^build\.mjs|^test\/gate\.mjs|^package/.test(f))
const touched = [...new Set(changed.map(f => (/^src\/games\/([^_/][^/]*)\//.exec(f) || [])[1]).filter(id => id && existsSync(`src/games/${id}/info.js`)))] // a shared folder such as arcade-kit has no menus to fit
if (shared || touched.length) {
  console.log(shared ? 'Shared code changed: running the quality gate on every game' : 'Running the quality gate on ' + touched.join(', '))
  execFileSync('node', ['build.mjs', '--dev'], { stdio: 'inherit' })
  try { execFileSync('node', ['gate.mjs', ...(shared ? [] : touched)], { stdio: 'inherit' }) } catch (e) { console.error('The quality gate failed, so nothing was released. Fix what it reports, or run `npm run gate -- <id>` to see it again.'); process.exit(1) }
  // Then the fit check walks the menus of the touched games at seven screen sizes: nothing may be off screen, cut off or overlapping.
  if (touched.length) try { execFileSync('node', ['test/fit-games.mjs', ...touched], { stdio: 'inherit' }) } catch (e) { console.error('The fit check failed, so nothing was released. Run `npm run fit -- <id>` to see it again.'); process.exit(1) }
}

for (let i = 0; i < 6; i++) {
  fetchMain()
  git('rebase', 'origin/main') // stops here if two people changed the same source
  execFileSync('node', ['build.mjs'], { stdio: 'inherit' })
  git('add', '-A', ...BUILT)
  const built = git('status', '--porcelain') !== ''
  if (built) git('commit', '-m', 'Rebuild games.html and the site' + (process.env.SHIP_TRAILER ? '\n\n' + process.env.SHIP_TRAILER : ''))
  execFileSync('node', ['check-secrets.mjs', '--outgoing'], { stdio: 'inherit' }) // stops here if there's a key in it
  try { git('push', 'origin', 'HEAD:main'); console.log('On main as ' + git('rev-parse', '--short', 'HEAD')); process.exit(0) } catch (e) {
    if (built) git('reset', '-q', '--hard', 'HEAD~1') // drops only the rebuild commit made just above
    if (!/rejected|fetch first|non-fast-forward/.test(String(e.stderr))) throw e
    console.log('Someone else pushed first, trying again')
  }
}
console.error('Main kept moving. Run it again.'); process.exit(1)
