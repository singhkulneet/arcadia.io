// Keystone: drop carved stones into a well. Five or more of one colour touching crumble away.
// Gold-ringed keystones also bring down their whole row. Pieces are dominoes and three-stone shapes.
// Two ways to play: the endless well, and the excavation, twelve buried sites where the aim is to dig
// relics out of the rubble. Rubble goes when stones crumble beside it.
import { rng, roundRect, createStage, createFx, createHud, createMenus, gestures, bestWatch, glow, offscreen, bestLine, record, topScore } from '../arcade-kit/kit.js'

const COLS = 8, ROWS = 13, C = 30, BW = COLS * C, BH = ROWS * C, GROUP = 5, RUBBLE = 9
// Sideways the panels sit beside the well; upright they sit above it.
const WIDE = { w: BW + 260, h: BH, x: 130, y: 0, next: [130 + BW + 24, 0, 100, 108], info: [10, 0, 96, 150], hold: [10, 162, 96, 90] }
const TALL = { w: BW + 20, h: BH + 104, x: 10, y: 104, next: [174, 0, 76, 92], info: [10, 0, 80, 92], hold: [94, 0, 76, 92], bottom: 96 }
const SHAPES = [[[0, 0], [1, 0]], [[-1, 0], [0, 0], [1, 0]], [[0, 0], [1, 0], [0, 1]]]
const COLORS = ['#e8625a', '#4aa8ff', '#52d68a', '#f2b93b', '#b476f0']
const MARKS = ['●', '▲', '■', '◆', '✚'] // so colour is never the only difference
const MODE = [
  { colors: 3, fall: 0.85, keyEvery: 7, winds: 2, goal: 30 },
  { colors: 4, fall: 0.62, keyEvery: 9, winds: 1, goal: 34 },
  { colors: 5, fall: 0.48, keyEvery: 10, winds: 0, goal: 38 },
]
const SITES = 12
const FINDS = ['a brass oil lamp', 'a mosaic of a heron', 'a set of bone dice', 'a merchant’s scales', 'a blue glass bottle', 'a bronze mirror',
  'a carved game board', 'a mason’s plumb line', 'a child’s clay horse', 'a silver hairpin', 'the arcade’s sundial', 'the founder’s keystone']
/** What a site starts with: how deep the rubble lies and how many relics are in it. */
const siteOf = n => ({ rows: Math.min(6, 3 + Math.floor(n / 3)), relics: Math.min(5, 2 + Math.floor(n / 3)) })
const parOf = n => { const s = siteOf(n); return s.rows * 4 + s.relics * 3 }
const SONG = { bpm: 96, bars: 4, tracks: [
  { wave: 'triangle', volume: 0.12, decay: 0.3, notes: 'E2 - B2 - E3 - B2 - C2 - G2 - C3 - G2 - D2 - A2 - D3 - A2 - B1 - F#2 - B2 - D#3 -' },
  { wave: 'square', volume: 0.025, decay: 0.25, filter: 2200, notes: 'B4 - - G4 - - E4 - C5 - - G4 - - E4 - D5 - - A4 - - F#4 - D#5 - - B4 - F#4 - -' },
], drums: { kick: 'x.......x...x...', hat: '..x...x...x...x.' } }

export default {
  id: 'keystone', saveVersion: 1,
  newSave: () => ({ level: 0, score: 0, diff: '', stones: 0, best: {}, dig: 0, digStars: [], relics: 0 }),
  describe: d => `Level ${d.level + 1}, best ${topScore(d)}${d.dig ? `, ${d.dig} sites dug` : ''}`,
  controls: {
    sets: {
      play: {
        touches: true,
        actions: {
          left: { keys: ['ArrowLeft', 'KeyA'], pad: ['LEFT'] }, right: { keys: ['ArrowRight', 'KeyD'], pad: ['RIGHT'] },
          turn: { keys: ['ArrowUp', 'KeyW', 'KeyX'], pad: ['A'], label: 'Turn' }, back: { keys: ['KeyZ'], pad: ['B'], label: 'Turn back' },
          soft: { keys: ['ArrowDown', 'KeyS'], pad: ['DOWN'], label: 'Fall faster' }, drop: { keys: ['Space'], pad: ['X'], label: 'Drop' }, hold: { keys: ['KeyC', 'ShiftLeft'], pad: ['Y', 'LB'], label: 'Hold a piece' },
        },
        axes: { x: { pad: 'LX' } },
        touch: { right: [{ action: 'turn', label: 'Turn', size: 'l' }, { action: 'drop', label: 'Drop' }] },
      },
      menu: { ui: true },
    },
    start: 'menu',
  },
  async create(ctx) {
    const mode = ctx.difficulty.mix(MODE), data = ctx.save.data
    let grid = [], piece = null, nextPiece = null, level = 0, score = 0, stones = 0, winds = mode.winds
    let held = null, swapped = false, beaten = () => false
    let playing = false, fall = 0, lock = 0, resolve = null, pieces = 0, chain = 0, clock = 0, repeat = 0
    let dig = -1, relics = 0, used = 0, bot = -1 // dig: the excavation site being played, or -1 in the endless well

    let L = WIDE
    const stage = createStage(ctx, view => (L = view.portrait ? TALL : WIDE), 0, { bottom: 8, paint: (g, view, st) => {
      const bg = g.createLinearGradient(0, 0, 0, view.h); bg.addColorStop(0, '#1d1a2e'); bg.addColorStop(0.6, '#4a2f3c'); bg.addColorStop(1, '#171016')
      g.fillStyle = bg; g.fillRect(0, 0, view.w, view.h)
      const r = rng(41)
      g.fillStyle = 'rgba(12,9,18,.55)'
      for (let x = -20; x < view.w; x += 110) { // a ruined arcade behind the well
        const top = view.h * (0.25 + r() * 0.35)
        g.fillRect(x, top, 28, view.h); g.beginPath(); g.arc(x + 69, top + 60, 55, Math.PI, 0); g.lineTo(x + 124, top); g.lineTo(x + 14, top); g.fill()
      }
      g.translate(st.ox + L.x * st.s, st.oy + L.y * st.s); g.scale(st.s, st.s)
      for (let y = 0; y < ROWS; y++) for (const x of [-14, BW + 2]) { // stone side walls
        const v = 26 + r() * 12
        roundRect(g, x, y * C + 1, 12, C - 2, 3); g.fillStyle = `hsl(25,12%,${v}%)`; g.fill()
      }
      g.fillStyle = 'rgba(8,8,14,.78)'; g.fillRect(0, 0, BW, BH)
      g.strokeStyle = 'rgba(255,230,200,.06)'; g.lineWidth = 1
      for (let x = 1; x < COLS; x++) { g.beginPath(); g.moveTo(x * C, 0); g.lineTo(x * C, BH); g.stroke() }
      g.fillStyle = `hsl(25,14%,30%)`; g.fillRect(-14, BH, BW + 28, 6)
    } })
    const fx = createFx(ctx), hud = createHud(ctx), menus = createMenus(ctx)

    const blocks = {}
    function block(c) {
      if (blocks[c]) return blocks[c]
      const s = offscreen(C * 3, C * 3), g = s.getContext('2d'); g.scale(3, 3)
      const col = c === RUBBLE ? '#77706a' : COLORS[c]
      roundRect(g, 1, 1, C - 2, C - 2, 6); g.fillStyle = col; g.fill()
      const sh = g.createLinearGradient(0, 0, C, C); sh.addColorStop(0, 'rgba(255,255,255,.45)'); sh.addColorStop(0.45, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.45)')
      g.fillStyle = sh; g.fill()
      roundRect(g, 5, 5, C - 10, C - 10, 4); g.fillStyle = col; g.fill()
      const r = rng(c + 3)
      for (let i = 0; i < 26; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.2)'; g.fillRect(3 + r() * (C - 7), 3 + r() * (C - 7), 1.5, 1.5) }
      if (c !== RUBBLE) { g.fillStyle = 'rgba(20,10,10,.5)'; g.font = '13px B612, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(MARKS[c], C / 2, C / 2 + 1) }
      return (blocks[c] = s)
    }
    function stone(g, x, y, s, scale = 1) {
      g.drawImage(block(s.c), x + C * (1 - scale) / 2, y + C * (1 - scale) / 2, C * scale, C * scale)
      if (s.relic) { // a find, still held in the rubble
        const cx = x + C / 2, cy = y + C / 2
        glow(g, cx, cy, 24, '#7fe9ff', 0.5 + 0.25 * Math.sin(clock * 4 + x))
        g.fillStyle = '#eaffff'; g.beginPath(); g.moveTo(cx, cy - 9); g.lineTo(cx + 8, cy); g.lineTo(cx, cy + 9); g.lineTo(cx - 8, cy); g.fill()
        g.fillStyle = '#39c4e6'; g.beginPath(); g.moveTo(cx, cy - 9); g.lineTo(cx + 8, cy); g.lineTo(cx, cy + 2); g.lineTo(cx - 8, cy); g.fill()
        g.strokeStyle = '#0b3d52'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, cy - 9); g.lineTo(cx + 8, cy); g.lineTo(cx, cy + 9); g.lineTo(cx - 8, cy); g.closePath(); g.stroke()
      }
      if (!s.key) return
      glow(g, x + C / 2, y + C / 2, 26, '#ffd76a', 0.45 + 0.2 * Math.sin(clock * 5))
      g.strokeStyle = '#ffe08a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 8, y + 6); g.lineTo(x + C - 8, y + 6); g.lineTo(x + C - 11, y + C - 6); g.lineTo(x + 11, y + C - 6); g.closePath(); g.stroke()
    }

    function makePiece() {
      pieces++
      const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)]
      const n = dig >= 0 ? Math.max(3, mode.colors - 1) : mode.colors // a dig is cramped, so it plays with one colour fewer
      const a = Math.floor(Math.random() * n), b = Math.random() < 0.55 ? a : Math.floor(Math.random() * n)
      const cells = shape.map(([x, y], i) => ({ x, y, c: i === shape.length - 1 ? b : a }))
      if (pieces % mode.keyEvery === 0) cells[Math.floor(Math.random() * cells.length)].key = true
      return { cells, x: 3, y: 0 }
    }
    const fits = (cells, px, py) => cells.every(c => { const x = px + c.x, y = py + c.y; return x >= 0 && x < COLS && y < ROWS && (y < 0 || !grid[y][x]) })
    function move(dx) { if (piece && fits(piece.cells, piece.x + dx, piece.y)) { piece.x += dx; lock = Math.min(lock, 0.25); ctx.audio.synth({ type: 'square', from: 190, time: 0.03, volume: 0.06 }); return true } return false }
    function rotate(way) {
      if (!piece) return
      const cells = piece.cells.map(c => ({ ...c, x: -way * c.y, y: way * c.x }))
      for (const [ox, oy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0]]) {
        if (!fits(cells, piece.x + ox, piece.y + oy)) continue
        piece.cells = cells; piece.x += ox; piece.y += oy; lock = Math.min(lock, 0.2)
        ctx.audio.synth({ type: 'triangle', from: 420, to: 560, time: 0.05, volume: 0.12 }); return
      }
    }
    function hold() { // set this piece aside, or swap it with the one set aside; once for each new piece
      if (!piece || resolve) return
      if (swapped) { ctx.audio.play('error', { volume: 0.4 }); return }
      const incoming = held || nextPiece
      const fresh = { cells: incoming.cells.map(c => ({ ...c })), x: 3, y: 0 }
      if (!fits(fresh.cells, fresh.x, fresh.y)) return
      if (!held) nextPiece = makePiece()
      held = { cells: piece.cells, x: 3, y: 0 }; piece = fresh; swapped = true; fall = 0; lock = 0
      ctx.audio.synth({ type: 'triangle', from: 300, to: 720, time: 0.12, volume: 0.16 })
    }
    const ghostY = () => { let y = piece.y; while (fits(piece.cells, piece.x, y + 1)) y++; return y }
    function hardDrop() {
      if (!piece) return
      const y = ghostY(); score += (y - piece.y); piece.y = y
      for (const c of piece.cells) fx.burst((piece.x + c.x + 0.5) * C, (piece.y + c.y + 1) * C, '#d9c7b0', 4, { speed: 70 })
      fx.shake(0.22); settle()
    }
    function settle() {
      for (const c of piece.cells) {
        const y = piece.y + c.y
        if (y >= 0) grid[y][piece.x + c.x] = { c: c.c, key: c.key, off: 0 }
      }
      const above = piece.cells.some(c => piece.y + c.y < 0)
      piece = null; chain = 0; used++; ctx.audio.play('land', { volume: 0.8 })
      const top = grid.findIndex(r => r.some(Boolean))
      ctx.audio.intensity(top < 0 ? 0 : Math.min(1, (ROWS - top) / (ROWS - 3))) // the music opens up as the well fills
      if (above) return full()
      resolve = { phase: 'fall', t: 0 }
    }
    function gravity() { // every stone settles on its own, so clears can set off more clears
      let moved = false
      for (let x = 0; x < COLS; x++) {
        let to = ROWS - 1
        for (let y = ROWS - 1; y >= 0; y--) {
          const s = grid[y][x]
          if (!s) continue
          if (to !== y) { grid[to][x] = s; grid[y][x] = null; s.off = -(to - y) * C; moved = true }
          to--
        }
      }
      return moved
    }
    function groups() {
      const seen = new Set(), out = new Set()
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const s = grid[y][x]
        if (!s || s.c === RUBBLE || seen.has(y * COLS + x)) continue
        const found = [y * COLS + x]; seen.add(y * COLS + x)
        for (let i = 0; i < found.length; i++) {
          const cx = found[i] % COLS, cy = (found[i] / COLS) | 0
          for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
            const k = ny * COLS + nx
            if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && !seen.has(k) && grid[ny][nx] && grid[ny][nx].c === s.c) { seen.add(k); found.push(k) }
          }
        }
        if (found.length >= GROUP) found.forEach(k => out.add(k))
      }
      if (!out.size) return null
      let rows = 0
      for (const k of [...out]) {
        const x = k % COLS, y = (k / COLS) | 0
        if (grid[y][x].key) { rows++; for (let i = 0; i < COLS; i++) if (grid[y][i]) out.add(y * COLS + i) }
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (grid[ny] && grid[ny][nx] && grid[ny][nx].c === RUBBLE) out.add(ny * COLS + nx)
      }
      return { cells: [...out], rows }
    }
    function crumble({ cells, rows }) {
      chain++
      if (chain > (data.chain || 0)) data.chain = chain
      const pts = cells.length * 10 * chain + rows * 150
      score += pts; stones += cells.length; data.stones += cells.length
      let sx = 0, sy = 0
      for (const k of cells) {
        const x = k % COLS, y = (k / COLS) | 0, s = grid[y][x]
        fx.burst((x + 0.5) * C, (y + 0.5) * C, s.c === RUBBLE ? '#a89f96' : COLORS[s.c], 9)
        if (s.relic) {
          relics--; score += 200; data.relics = (data.relics || 0) + 1
          fx.burst((x + 0.5) * C, (y + 0.5) * C, '#7fe9ff', 22, { speed: 190, grav: 40 }); fx.word((x + 0.5) * C, (y - 0.4) * C, relics ? 'Relic! +200' : 'The last relic!', '#9ff2ff', 18); ctx.audio.play('coin')
        }
        grid[y][x] = null; sx += x; sy += y
      }
      fx.word((sx / cells.length + 0.5) * C, (sy / cells.length) * C, (chain > 1 ? `Chain ×${chain}  ` : '') + '+' + pts, chain > 1 ? '#ffe27a' : '#ffffff', 14 + chain * 3)
      if (rows) { fx.word(BW / 2, BH * 0.3, 'Keystone!', '#ffd34d', 26); ctx.audio.play('explode', { volume: 0.4 }) }
      fx.shake(0.15 + chain * 0.12 + rows * 0.3); ctx.input.rumble(0.4, 60)
      for (let i = 0; i < 3; i++) ctx.audio.synth({ type: 'triangle', from: 330 * 2 ** ((chain * 2 + i * 4) / 12), time: 0.25, volume: 0.2, delay: i * 0.06 })
      ctx.audio.synth({ noise: 1, time: 0.3, volume: 0.25, filter: [1800, 200] })
    }
    function spawn() {
      piece = nextPiece; nextPiece = makePiece(); fall = 0; lock = 0; swapped = false
      if (!fits(piece.cells, piece.x, piece.y)) full()
    }
    function full() {
      piece = null; resolve = null
      if (winds > 0) { // a second wind: the bottom rows fall away
        winds--
        for (let y = ROWS - 5; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (grid[y][x]) fx.burst((x + 0.5) * C, (y + 0.5) * C, '#ffd34d', 5)
        grid.splice(ROWS - 5, 5); for (let i = 0; i < 5; i++) grid.unshift(Array(COLS).fill(null))
        fx.word(BW / 2, BH * 0.4, 'Second wind', '#ffe27a', 24); fx.shake(0.8); ctx.audio.play('power')
        resolve = { phase: 'fall', t: 0 }
        return
      }
      playing = false; ctx.audio.play('lose'); ctx.audio.intensity(0)
      if (dig >= 0) {
        const site = dig
        return menus.show({ title: 'The dig caved in', stats: `${relics} ${relics === 1 ? 'relic' : 'relics'} still buried at site ${site + 1}`, buttons: [
          { label: `Dig site ${site + 1} again`, primary: true, run: () => begin(0, 0, site) }, { label: 'Back to camp', run: home }] })
      }
      const best = record(data, ctx, score); data.score = 0; ctx.save.commit()
      const at = level
      menus.show({ title: best ? 'New best!' : 'The well is full', stats: `${score} points on level ${at + 1}`, buttons: [
        { label: `Retry level ${at + 1}`, primary: true, run: () => begin(at, 0) }, { label: 'Start over', run: () => begin(0, 0) }] })
    }
    function siteDone() {
      playing = false; piece = null; resolve = null
      const site = dig, par = parOf(site), stars = used <= par ? 3 : used <= par * 1.5 ? 2 : 1
      data.dig = Math.max(data.dig || 0, site + 1)
      data.digStars = data.digStars || []; data.digStars[site] = Math.max(data.digStars[site] || 0, stars)
      for (let i = 0; i < site; i++) data.digStars[i] = data.digStars[i] || 0 // no holes in the list
      ctx.save.commit(); ctx.audio.play('win'); ctx.audio.intensity(0); fx.confetti(BW)
      const last = site + 1 >= SITES
      menus.show({ title: last ? 'The arcade is uncovered' : `Site ${site + 1} cleared`, text: `You dug out ${FINDS[site]}.${last ? ' Every find is safe in the museum now.' : ''}`, stars,
        stats: `${used} pieces used. Three stars at ${par} or fewer.`, buttons: [
          !last && { label: `Site ${site + 2}`, primary: true, run: () => begin(0, 0, site + 1) },
          { label: 'Back to camp', primary: last, run: home }].filter(Boolean) })
    }
    function rise() {
      if (grid[0].some(Boolean)) return
      grid.shift()
      const gap = Math.floor(Math.random() * COLS)
      grid.push(Array.from({ length: COLS }, (_, x) => x === gap ? null : { c: RUBBLE, off: 0 }))
      fx.shake(0.4); ctx.audio.play('hit')
    }
    function levelUp() {
      level++; stones = 0; data.level = level; data.score = score; data.diff = ctx.difficulty.id
      record(data, ctx, score); ctx.save.commit()
      fx.banner(BW / 2, BH * 0.3, `Level ${level + 1}`, 'The stones fall faster', '#9fe8ff'); ctx.audio.play('win', { volume: 0.6 })
    }

    const empty = () => Array.from({ length: ROWS }, () => Array(COLS).fill(null))
    /** A site: rubble with a gap or two in each row, a few loose stones caught in it, and the relics. */
    function bury(site) {
      const r = rng(site * 53 + 11), { rows, relics: want } = siteOf(site), cells = []
      for (let y = ROWS - rows; y < ROWS; y++) {
        const gap = Math.floor(r() * COLS), gap2 = r() < 0.4 ? Math.floor(r() * COLS) : -1
        for (let x = 0; x < COLS; x++) {
          if (x === gap || x === gap2) continue
          const loose = r() < 0.14
          grid[y][x] = { c: loose ? Math.floor(r() * 3) : RUBBLE, off: 0 }
          if (!loose) cells.push(grid[y][x])
        }
      }
      relics = 0
      while (relics < want) { const s = cells[Math.floor(r() * cells.length)]; if (!s.relic) { s.relic = true; relics++ } }
    }
    function begin(n, pts, site = -1) {
      dig = site; level = n; score = pts; stones = 0; winds = site < 0 ? mode.winds : 0; pieces = 0; used = 0; grid = empty(); fx.clear(); resolve = null; relics = 0
      if (site >= 0) bury(site)
      held = null; beaten = site < 0 ? bestWatch(data, ctx) : () => false; nextPiece = makePiece(); spawn(); playing = true; ctx.audio.song(SONG); ctx.audio.intensity(0)
      if (site < 0) fx.banner(BW / 2, BH * 0.3, `Level ${n + 1}`, 'Tap HOLD to save a piece for later')
      else fx.banner(BW / 2, BH * 0.3, `Site ${site + 1}`, 'Crumble stones beside the rubble to dig', '#9ff2ff')
    }
    function home() {
      playing = false
      const resume = data.diff === ctx.difficulty.id && data.level > 0
      const dug = Math.min(SITES, data.dig || 0), stars = (data.digStars || []).reduce((a, b) => a + (b || 0), 0)
      menus.show({
        title: 'Keystone', text: 'Five or more matching stones that touch crumble away. Gold keystones take their whole row. Drag to move, tap to turn, flick down to drop, tap HOLD to swap.',
        stats: `${bestLine(data, ctx)}${dug ? ` · ${dug} of ${SITES} sites dug, ${stars}★` : ''}`,
        buttons: [
          resume && { label: `Continue: level ${data.level + 1}`, sub: `${data.score} points`, primary: true, run: () => begin(data.level, data.score) },
          { label: resume ? 'New run' : 'Endless well', primary: !resume, run: () => begin(0, 0) },
          { label: dug < SITES ? `Excavation: site ${dug + 1}` : 'Excavation: dig again', sub: dug < SITES ? 'Free the relics from the rubble' : 'All twelve finds are in the museum', run: () => begin(0, 0, dug < SITES ? dug : 0) },
        ].filter(Boolean),
      })
    }
    function botMove() { // for the tests: a so-so player that puts each piece low down beside its own colour, and sometimes just anywhere
      let best = null, cells = piece.cells
      for (let turn = 0; turn < 4; turn++) {
        for (let x = -1; x <= COLS; x++) {
          if (!fits(cells, x, piece.y)) continue
          let y = piece.y; while (fits(cells, x, y + 1)) y++
          let v = Math.random() < bot ? Math.random() * 1000 : 0
          for (const c of cells) {
            const cx = x + c.x, cy = y + c.y
            v += cy * 3 - (cy < 4 ? 60 : 0)
            for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1]]) { const s = grid[ny] && grid[ny][nx]; if (s && s.c === c.c) v += 12; if (s && s.relic) v += 4 }
          }
          if (!best || v > best.v) best = { v, x, cells }
        }
        cells = cells.map(c => ({ ...c, x: -c.y, y: c.x }))
      }
      if (best) { piece.cells = best.cells; piece.x = best.x }
      hardDrop()
    }

    let g0 = null
    const fingers = gestures(ctx, {
      down: p => {
        if (!playing) return
        const [hx, hy, hw, hh] = L.hold, x = (p.x - stage.ox) / stage.s, y = (p.y - stage.oy) / stage.s
        if (x >= hx && x <= hx + hw && y >= hy && y <= hy + hh) { g0 = null; return hold() }
        g0 = { ...p, sx: p.x, sy: p.y, moved: false, at: performance.now() }
      },
      move: p => {
        if (!g0 || p.id !== g0.id || !playing) return
        const step = C * stage.s * 0.95
        while (Math.abs(p.x - g0.x) >= step) { const d = Math.sign(p.x - g0.x); move(d); g0.x += d * step; g0.moved = true }
        if (piece && p.y - g0.y > step && p.y - g0.sy > Math.abs(p.x - g0.sx) && performance.now() - g0.at > 340) { if (fits(piece.cells, piece.x, piece.y + 1)) piece.y++; g0.y += step; g0.moved = true }
      },
      up: p => {
        if (!g0 || p.id !== g0.id || !playing) return
        const dt = performance.now() - g0.at, dy = p.y - g0.sy
        if (dy > 50 && dt < 340 && dy > Math.abs(p.x - g0.sx) * 1.5) hardDrop()
        else if (!g0.moved && Math.hypot(p.x - g0.sx, dy) < 12) rotate(1)
        g0 = null
      },
    })

    function update(dt) {
      clock += dt; fx.update(dt)
      for (const row of grid) for (const s of row) if (s && s.off < 0) s.off = Math.min(0, s.off + dt * 520)
      if (!playing) return
      fingers()
      const i = ctx.input
      if (resolve) {
        resolve.t += dt
        if (resolve.phase === 'fall') {
          if (grid.some(r => r.some(s => s && s.off < 0))) return
          if (gravity()) return
          const g = groups()
          if (g) resolve = { phase: 'flash', t: 0, ...g }
          else {
            resolve = null
            if (chain > 0 && dig < 0 && grid.every(r => r.every(s => !s))) { score += 500; fx.word(BW / 2, BH * 0.5, 'Clean sweep! +500', '#9fe8ff', 22); ctx.audio.play('power', { volume: 0.6 }) }
            if (dig >= 0 && relics <= 0) return siteDone()
            if (dig < 0 && stones >= mode.goal) levelUp()
            const every = dig < 0 && ctx.difficulty.t > 1 ? Math.round(9 + (2 - ctx.difficulty.t) * 14) : 0 // stones push up from below past Hard, more often towards Brutal
            if (every && pieces % every === 0) rise()
            spawn()
          }
        } else if (resolve.t > 0.28) { crumble(resolve); resolve = { phase: 'fall', t: 0 } }
        return
      }
      if (!piece) return
      if (__DEV__ && bot >= 0) return botMove()
      const dir = (i.down('right') || i.axis('x') > 0.5 ? 1 : 0) - (i.down('left') || i.axis('x') < -0.5 ? 1 : 0)
      if (!dir) repeat = 0
      else { if (repeat === 0) { move(dir); repeat = dt } else { repeat += dt; if (repeat > 0.2) { move(dir); repeat -= 0.07 } } }
      if (i.pressed('hold')) hold()
      if (i.pressed('turn')) rotate(1)
      if (i.pressed('back')) rotate(-1)
      if (i.pressed('drop')) return hardDrop()
      const interval = Math.max(0.09, mode.fall * (dig < 0 ? 0.9 ** level : 0.96 ** dig))
      if (!fits(piece.cells, piece.x, piece.y + 1)) { lock += dt; if (lock > ctx.difficulty.mix([0.7, 0.42, 0.42])) settle(); return }
      if (beaten(score)) { fx.word(BW / 2, BH * 0.18, 'New best!', '#ffe27a', 22); ctx.audio.play('power', { volume: 0.5 }) }
      fall += dt * (i.down('soft') ? Math.max(1, interval / 0.045) : 1)
      while (fall >= interval && piece && fits(piece.cells, piece.x, piece.y + 1)) { fall -= interval; piece.y++; lock = 0 }
    }

    function render() {
      const g = stage.g
      stage.begin(...fx.offset())
      g.save(); g.translate(L.x, L.y)
      if (playing && grid.slice(0, 4).some(r => r.some(Boolean))) { // the well is nearly full
        const beat = 0.3 + 0.2 * Math.sin(clock * 6)
        g.fillStyle = `rgba(255,60,70,${beat * 0.35})`; g.fillRect(0, 0, BW, C * 2)
        g.strokeStyle = `rgba(255,90,90,${beat + 0.3})`; g.lineWidth = 3; g.strokeRect(1.5, 1.5, BW - 3, BH - 3)
      }
      const doomed = resolve && resolve.phase === 'flash' ? new Set(resolve.cells) : null
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const s = grid[y] && grid[y][x]
        if (!s) continue
        const going = doomed && doomed.has(y * COLS + x)
        stone(g, x * C, y * C + s.off, s, going ? 1 + resolve.t * 0.5 : 1)
        if (going) { g.globalAlpha = 0.35 + 0.35 * Math.sin(resolve.t * 40); g.fillStyle = '#fff'; g.fillRect(x * C + 1, y * C + 1, C - 2, C - 2); g.globalAlpha = 1 }
      }
      if (piece) {
        const gy = ghostY()
        for (const c of piece.cells) if (gy + c.y >= 0) {
          g.strokeStyle = COLORS[c.c]; g.globalAlpha = 0.55; g.lineWidth = 2
          roundRect(g, (piece.x + c.x) * C + 3, (gy + c.y) * C + 3, C - 6, C - 6, 5); g.stroke(); g.globalAlpha = 1
        }
        for (const c of piece.cells) if (piece.y + c.y >= 0) stone(g, (piece.x + c.x) * C, (piece.y + c.y) * C, c)
      }
      fx.draw(g)
      g.restore()
      const panel = ([x, y, w, h]) => { roundRect(g, x, y, w, h, 10); g.fillStyle = 'rgba(12,10,18,.7)'; g.fill(); g.strokeStyle = 'rgba(255,220,180,.18)'; g.lineWidth = 1; g.stroke() }
      const label = (text, x, y, size = 11, col = '#c9bfb4') => { g.fillStyle = col; g.font = `700 ${size}px B612, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y) }
      const [nx, ny, nw, nh] = L.next, [ix, iy, iw] = L.info, [hx, hy, hw, hh] = L.hold
      const preview = (p, x, y, w, h) => { // a waiting piece, shrunk to sit inside its panel
        const xs = p.cells.map(c => c.x), ys = p.cells.map(c => c.y)
        const mx = (Math.min(...xs) + Math.max(...xs) + 1) / 2, my = (Math.min(...ys) + Math.max(...ys) + 1) / 2
        g.save(); g.translate(x + w / 2, y + h / 2 + 8); g.scale(0.75, 0.75)
        for (const c of p.cells) stone(g, (c.x - mx) * C, (c.y - my) * C, c)
        g.restore()
      }
      panel(L.next); label('NEXT', nx + nw / 2, ny + 14)
      if (nextPiece) preview(nextPiece, nx, ny, nw, nh)
      panel(L.hold); label('HOLD', hx + hw / 2, hy + 14, 11, swapped ? '#776f68' : '#ffe08a')
      if (held) { g.globalAlpha = swapped ? 0.45 : 1; preview(held, hx, hy, hw, hh); g.globalAlpha = 1 }
      else label('tap', hx + hw / 2, hy + hh / 2 + 8, 11, '#776f68')
      panel(L.info)
      const rows = dig >= 0 ? [['SITE', String(dig + 1)], ['RELICS', String(Math.max(0, relics))], ['PIECES', String(used)]]
        : [['LEVEL', String(level + 1)], ['TO NEXT', String(Math.max(0, mode.goal - stones))], ['WINDS', winds ? '✦'.repeat(winds) : '–']]
      rows.forEach(([name, value], i) => {
        if (L === TALL) { label(name, ix + iw / 2, iy + 12 + i * 28, 8); label(value, ix + iw / 2, iy + 24 + i * 28, 13, i === 2 ? '#ffd76a' : '#fff') }
        else { label(name, ix + iw / 2, iy + 16 + i * 50); label(value, ix + iw / 2, iy + 38 + i * 50, i === 2 && dig < 0 ? 14 : 20, i === 2 && dig < 0 ? '#ffd76a' : '#fff') }
      })
      hud.set(dig >= 0 ? [['Score', score], ['Three stars', `${parOf(dig)} pieces`]] : [['Score', score], ['Best', data.best[ctx.difficulty.id] || 0]])
    }

    grid = empty(); level = data.level; nextPiece = makePiece(); home()
    // for the tests: a so-so player (n is how often it drops a piece just anywhere), and a look at the well
    if (__DEV__) ctx.canvas.dev = {
      bot(n) { bot = n }, begin(n, site) { menus.close(); ctx.setControls('play'); begin(n, 0, site) },
      get: () => ({ level, score, playing, dig, relics, pieces: used, winds, dug: data.dig || 0, stars: data.digStars || [], rubble: grid.flat().filter(s => s && s.c === RUBBLE).length, menu: menus.open }),
    }
    return {
      update, render,
      resize: v => stage.resize(v), setQuality() {}, destroy() { menus.close() },
      pauseItems: () => [{ label: dig >= 0 ? 'Restart site' : 'Restart level', run: () => { menus.close(); ctx.setControls('play'); begin(dig >= 0 ? 0 : level, 0, dig) } }, ...(dig >= 0 ? [{ label: 'Back to camp', run: home }] : [])],
    }
  },
}
