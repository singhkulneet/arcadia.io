// npm run new-game <id> "Title": makes src/games/<id>/ with a small game that already runs. Nothing else needs editing.
import { mkdir, writeFile, readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
const [id, title] = process.argv.slice(2)
if (!/^[a-z][a-z0-9-]{2,30}$/.test(id || '') || !title) { console.error('Usage: npm run new-game my-game "My Game"   (small letters, digits and dashes)'); process.exit(1) }
const dir = `src/games/${id}`
if (existsSync(dir)) { console.error(`${dir} already exists.`); process.exit(1) }
const others = (await readdir('src/games', { withFileTypes: true })).filter(d => d.isDirectory() && d.name !== 'sandbox').length
const text = JSON.stringify

await mkdir(dir)
await writeFile(`${dir}/info.js`, `// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad } from '../../shell/art-kit.js'
import progress from './progress.js'

export default {
  id: ${text(id)},
  title: ${text(title)},
  kind: 'What it is, in two or three words',
  text: 'What you do in it, in a sentence or two.',
  category: 'classic', // one of CATEGORIES in src/shell/catalog.js
  players: { max: 1 }, // or { max: 2, on: 'touch' | 'computer' | 'both' } for people sharing one device
  orientation: 'landscape', // or 'portrait' or 'any'
  order: ${(others + 1) * 10},
  ready: false, // true when it's worth playing
  progress,
  art: () => svg(${text(id)}, grad('${id}-sky', [[0, '#2f9fe8'], [1, '#fff0c4']]), '<rect width="200" height="280" fill="url(#${id}-sky)"/>'),
}
`)
await writeFile(`${dir}/progress.js`, `// Stars, scores, achievements and daily challenges, all read from the save. See "Progress" in INTERFACES.md.
export default {
  scores: [{ id: 'best', label: 'Best score', of: d => d.best }],
  goals: [{ id: 'ten', title: 'Getting there', text: 'Score 10', of: d => d.best, goal: 10 }],
  daily: [{ id: 'ten', text: 'Score 10', of: d => d.best, goal: 10, best: true }],
}
`)
await writeFile(`${dir}/index.js`, `// ${title}. The contract is in INTERFACES.md.
export default {
  id: ${text(id)},
  saveVersion: 1,
  newSave: () => ({ best: 0 }),
  describe: d => \`Best \${d.best}\`,
  controls: { sets: { play: { touches: true, actions: { go: { keys: ['Space'], pad: ['A'], label: 'Go' } } } }, start: 'play' },
  async create(ctx) {
    const g = ctx.canvas.getContext('2d', { alpha: false })
    let view = ctx.view, score = 0
    return {
      update() {
        if (ctx.input.pressed('go') || ctx.input.touches.some(t => t.fresh)) {
          score++; ctx.audio.play('coin')
          if (score > ctx.save.data.best) { ctx.save.data.best = score; ctx.save.commit() }
        }
      },
      render() {
        g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0)
        g.fillStyle = '#16324a'; g.fillRect(0, 0, view.w, view.h)
        g.fillStyle = '#fff'; g.font = '40px B612'; g.textAlign = 'center'; g.fillText(String(score), view.w / 2, view.h / 2)
      },
      resize(v) { view = v; ctx.canvas.width = v.w * v.dpr; ctx.canvas.height = v.h * v.dpr },
      setQuality() {},
      destroy() {},
    }
  },
}
`)
console.log(`Made ${dir}. Try it: npm run dev, then open dist/dev.html#play=${id}`)
