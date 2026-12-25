// Relay Run: a little courier robot carries power cells across a busy spaceport, left to right.
// Twist: a rechargeable jet hop clears two lanes at once.
// The port has lost its power, and every cell Pip delivers relights a part of it; dispatch talks him
// through. Lanes are deck, drone roads, coolant channels with floating pads, rail, and laser gates
// that sweep one half of the lane and then the other. Data chips lie about for the brave.
import { clamp, lerp, rng, roundRect, createStage, createFx, createHud, createMenus, gestures, bestWatch, glow, bestLine, record, topScore } from '../arcade-kit/kit.js'

const ROWS = 8, T = 44, VW = 16 * T, H = ROWS * T, LEG = 18
const MODE = [
  { speed: 0.7, gap: 1.35, shields: 1, chase: 0, warn: 1.3, pad: 1.35 },
  { speed: 1, gap: 1, shields: 0, chase: 0.22, warn: 0.95, pad: 1 },
  { speed: 1.35, gap: 0.82, shields: 0, chase: 0.42, warn: 0.7, pad: 0.8 },
]
const ZONES = [
  { name: 'Cargo dock', deck: '#39465c', deck2: '#334057', road: '#1b2130', water: '#0e5a66', lamp: '#ffb648' },
  { name: 'Hydroponics', deck: '#35553f', deck2: '#2f4c39', road: '#20261f', water: '#1d4f8a', lamp: '#9dff8a' },
  { name: 'Reactor ring', deck: '#57384a', deck2: '#4d3142', road: '#241a24', water: '#6a2aa0', lamp: '#ff6fae' },
  { name: 'Ice hangar', deck: '#7d93ab', deck2: '#72889f', road: '#3a485a', water: '#16324f', lamp: '#8fe9ff' },
  { name: 'Sky bridge', deck: '#5b4a70', deck2: '#514166', road: '#231c33', water: '#b3541e', lamp: '#ffd76a' },
]
// What dispatch says as each leg begins.
const LINES = ['“Dock nine is dark, Pip. Go.”', '“Good. The greenhouse lamps next.”', '“Reactor ring is cold. Hurry.”', '“Hangar doors are frozen shut.”', '“The bridge lights are yours now.”',
  '“Half the port is lit. Keep on.”', '“Crops are saved. One more ring.”', '“Reactor is humming again!”', '“Ships can land. Nearly there.”', '“Last cell, Pip. Bring it home.”',
  '“The whole port is lit. Thank you.”', '“Extra runs? You never stop.”']
// Courier paint, opened by delivering cells over all runs.
const PAINT = [['Sunset', '#ff8a4a', 0], ['Lagoon', '#2fd6c4', 5], ['Violet', '#a57bff', 15], ['Crimson', '#ff4f6d', 30], ['Gold', '#ffd34d', 50]]
const HOPS = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }
const SONG = { bpm: 124, bars: 4, tracks: [
  { wave: 'square', volume: 0.05, decay: 0.14, filter: 900, notes: 'C2 C3 - C2 - C3 C2 - A1 A2 - A1 - A2 A1 - F1 F2 - F1 - F2 F1 - G1 G2 - G1 - G2 A#1 B1' },
  { wave: 'triangle', volume: 0.07, decay: 0.2, notes: 'E4 - G4 - - C5 - - E4 - A4 - - C5 - - F4 - A4 - - C5 - - D5 - B4 - G4 - - -' },
], drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.' } }

export default {
  id: 'relay-run', saveVersion: 1,
  newSave: () => ({ legs: 0, score: 0, diff: '', delivered: 0, best: {} }),
  describe: d => `${d.delivered} cells delivered, best ${topScore(d)}`,
  controls: {
    sets: {
      play: {
        touches: true,
        actions: {
          right: { keys: ['ArrowRight', 'KeyD'], pad: ['RIGHT'], label: 'Forward' }, left: { keys: ['ArrowLeft', 'KeyA'], pad: ['LEFT'], label: 'Back' },
          up: { keys: ['ArrowUp', 'KeyW'], pad: ['UP'] }, down: { keys: ['ArrowDown', 'KeyS'], pad: ['DOWN'] },
          jet: { keys: ['Space', 'ShiftLeft'], pad: ['A', 'X'], label: 'Jet hop' },
        },
        axes: { x: { pad: 'LX' }, y: { pad: 'LY' } },
        touch: { right: [{ action: 'jet', label: 'Jet', size: 'l' }] },
      },
      menu: { ui: true },
    },
    start: 'menu',
  },
  async create(ctx) {
    const mode = ctx.difficulty.mix(MODE), data = ctx.save.data
    let lanes = new Map(), leg = 0, score = 0, cam = 0, camPrev = 0, chase = -8, playing = false, clock = 0
    let beaten = () => false
    let shields = mode.shields, jets = 2, far = 0, legTime = 0, queued = null, dead = 0
    let auto = false, autoWait = 0, squash = 0, chips = 0, lastHit = ''
    const bot = { x: 1, y: 3, hop: null, face: 1 }

    const stage = createStage(ctx, VW, H, { paint: (g, view) => {
      const bg = g.createLinearGradient(0, 0, 0, view.h); bg.addColorStop(0, '#060a18'); bg.addColorStop(1, '#171233')
      g.fillStyle = bg; g.fillRect(0, 0, view.w, view.h)
      const r = rng(8)
      for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(220,235,255,${0.2 + r() * 0.6})`; g.fillRect(r() * view.w, r() * view.h, r() < 0.1 ? 2 : 1, 1) }
    } })
    const fx = createFx(ctx), hud = createHud(ctx), menus = createMenus(ctx)

    // ---- the port is built a leg at a time: safe deck at both ends, hazards between ----
    function laneAt(x) {
      let l = lanes.get(x)
      if (!l) lanes.set(x, l = makeLane(x))
      return l
    }
    function makeLane(x) {
      const r = rng(Math.abs(x * 7919 + 13) + 1); r(); r()
      const i = ((x % LEG) + LEG) % LEG, n = Math.floor(x / LEG), hard = Math.min(1, n / 8)
      const l = { x, type: 'deck', blocks: [], items: [], pickup: -1, chip: -1 }
      if (x <= 1) return l
      if (i === 0) { l.type = 'pad'; return l }
      if (i === 1) return l
      const roll = r()
      const before = laneAt(x - 1).type
      if (roll < 0.2 || (before !== 'deck' && roll < 0.34)) {
        for (let k = 0; k < 2; k++) if (r() < 0.7) l.blocks.push(Math.floor(r() * ROWS))
        if (r() < 0.45) { const p = Math.floor(r() * ROWS); if (!l.blocks.includes(p)) l.pickup = p }
        if (r() < 0.35) { const p = Math.floor(r() * ROWS); if (!l.blocks.includes(p) && p !== l.pickup) l.chip = p }
        return l
      }
      const dir = r() < 0.5 ? -1 : 1, span = ROWS + 6
      if (roll < 0.62) {
        l.type = 'road'; l.v = dir * (1.3 + r() * 1.6 + hard) * mode.speed
        let at = r() * 3
        while (at < span - 1.5) { const len = r() < 0.25 ? 2 : 1.15; l.items.push({ at, len, hue: Math.floor(r() * 4) }); at += len + (2.2 + r() * 3) * mode.gap }
      } else if (roll < 0.85 && before !== 'water') {
        l.type = 'water'; l.v = dir * (0.8 + r() * 0.9 + hard * 0.5) * mode.speed
        const count = 4, len = (r() < 0.5 ? 2.2 : 1.8) * mode.pad
        for (let k = 0; k < count; k++) l.items.push({ at: k * span / count + r() * 0.5, len })
      } else if (roll >= 0.93 && n >= 1) { // a laser gate, from the second leg on: it burns one side of the lane, rests, then the other
        l.type = 'laser'; l.period = (3.2 + r() * 1.6) * mode.gap; l.phase = r() * l.period; l.split = 3 + Math.floor(r() * 3)
      } else {
        l.type = 'rail'; l.v = dir * 26; l.period = (3.4 + r() * 3) * mode.gap; l.phase = r() * l.period
      }
      l.span = span
      if (l.type !== 'water' && r() < 0.4) l.chip = Math.floor(r() * ROWS)
      return l
    }
    const itemY = (l, it, at = clock) => ((((it.at + l.v * at) % l.span) + l.span) % l.span) - 3
    const railState = (l, at = clock) => {
      const t = (at + l.phase) % l.period, passing = t > l.period - 0.55
      const k = (t - (l.period - 0.55)) / 0.55
      return { warn: !passing && t > l.period - 0.55 - mode.warn, train: passing ? (l.v > 0 ? lerp(-9, ROWS + 1, k) : lerp(ROWS + 1, -9, k)) : null }
    }
    /** Which rows the gate is on at a moment: it charges (a thin line, harmless) for a while before each burn. */
    const laserState = (l, at = clock) => {
      const half = l.period / 2, t = (((at + l.phase) % l.period) + l.period) % l.period, side = t < half ? 0 : 1, into = t - side * half
      const charge = Math.min(half * 0.55, 0.5 + mode.warn * 0.5)
      return { from: side ? l.split : 0, to: side ? ROWS : l.split, on: into >= charge, k: into / charge }
    }
    /** Would the courier be hurt standing in this lane at this row and time? */
    function unsafe(l, y, at) {
      if (l.type === 'road') return l.items.some(it => { const iy = itemY(l, it, at); return y + 0.75 > iy + 0.1 && y + 0.25 < iy + it.len - 0.1 })
      if (l.type === 'rail') { const s = railState(l, at); return s.train !== null && y + 0.8 > s.train && y + 0.2 < s.train + 8 }
      if (l.type === 'laser') { const s = laserState(l, at); return s.on && y >= s.from && y < s.to }
      if (l.type === 'water') return !l.items.some(it => { const iy = itemY(l, it, at); return y + 0.5 > iy - 0.2 && y + 0.5 < iy + it.len + 0.2 })
      return false
    }

    function reset() { // back to the last delivery pad
      bot.x = leg * LEG; bot.y = 3; bot.hop = null; chase = bot.x - 7; far = bot.x; queued = null; dead = 0
      cam = camPrev = Math.max(-1, bot.x - 3); jets = Math.max(jets, 2); legTime = 0
    }
    const unlocked = () => PAINT.filter(p => data.delivered >= p[2])
    const paint = () => unlocked().find(p => p[0] === data.paint) || unlocked().pop()
    function begin(n, pts) {
      leg = n; score = pts; shields = mode.shields; jets = 2; lanes = new Map(); fx.clear(); reset(); beaten = bestWatch(data, ctx); playing = true; chips = 0; ctx.audio.song(SONG)
      fx.banner(cam * T + VW / 2, H * 0.3, ZONES[n % ZONES.length].name, LINES[Math.min(n, LINES.length - 1)], ZONES[n % ZONES.length].lamp)
    }

    function hop(name, jet) {
      if (dead) return
      if (bot.hop) { queued = [name, jet]; return }
      let [dx, dy] = HOPS[name]
      if (jet) { if (jets <= 0) { ctx.audio.play('error', { volume: 0.5 }); return } dx *= 3; dy *= 3 }
      let nx = bot.x + dx, ny = bot.y + dy
      const from = laneAt(bot.x)
      if (from.type !== 'water') ny = Math.round(ny)
      ny = clamp(ny, 0, ROWS - 1)
      let to = laneAt(nx)
      if (to.type !== 'water') ny = Math.round(ny)
      if (nx < Math.max(-0, Math.ceil(chase) , Math.floor(cam)) || (to.type === 'deck' && to.blocks.includes(ny))) { if (!jet) { ctx.audio.synth({ from: 120, time: 0.06, volume: 0.2 }); return } nx = bot.x; ny = bot.y }
      if (jet) { jets--; ctx.audio.play('whoosh'); fx.burst((bot.x + 0.5) * T, (bot.y + 0.7) * T, '#8fe9ff', 16, { grav: 60 }) }
      else ctx.audio.synth({ type: 'square', from: 300, to: 520, time: 0.07, volume: 0.08 })
      if (dx) bot.face = Math.sign(dx)
      bot.hop = { fx: bot.x, fy: bot.y, tx: nx, ty: ny, t: 0, time: jet ? 0.3 : 0.12, jet }
    }
    function land() {
      const h = bot.hop; bot.hop = null; bot.x = h.tx; bot.y = h.ty; squash = 0.14
      const l = laneAt(bot.x)
      if (l.type !== 'water' && ctx.quality.level > 0) fx.burst((bot.x + 0.5) * T, (bot.y + 0.82) * T, '#c9d3e6', h.jet ? 10 : 4, { speed: h.jet ? 90 : 45, grav: 0, size: 2.4, life: 0.35 })
      if (l.chip >= 0 && l.chip === Math.round(bot.y) && l.type !== 'water') {
        const pts = 25 * (ctx.difficulty.level + 1)
        l.chip = -1; chips++; score += pts; data.chips = (data.chips || 0) + 1
        fx.word((bot.x + 0.5) * T, bot.y * T, '+' + pts, '#b7ff9a', 13); fx.burst((bot.x + 0.5) * T, (bot.y + 0.5) * T, '#b7ff9a', 8, { speed: 80 })
        ctx.audio.synth({ type: 'square', from: 880 * 2 ** ((chips % 8) / 12), to: 1320, time: 0.07, volume: 0.1 })
      }
      if (bot.x > far) { score += (bot.x - far) * 10 * (ctx.difficulty.level + 1); far = bot.x }
      if (l.pickup === Math.round(bot.y)) { l.pickup = -1; jets = Math.min(4, jets + 1); score += 50; ctx.audio.play('coin'); fx.word((bot.x + 0.5) * T, bot.y * T, '+1 jet', '#8fe9ff', 14) }
      if (l.type === 'pad' && bot.x > leg * LEG) deliver()
    }
    function deliver() {
      leg = bot.x / LEG
      const quick = Math.max(0, Math.round(600 - legTime * 20)), pts = 500 * (ctx.difficulty.level + 1) + quick
      score += pts; data.delivered++; data.legs = leg; data.diff = ctx.difficulty.id; data.score = score
      record(data, ctx, score); ctx.save.commit()
      shields = mode.shields; jets = Math.max(jets, 2); legTime = 0; chase = Math.min(chase, bot.x - 7)
      fx.word((bot.x + 0.5) * T, bot.y * T - 16, `Delivered +${pts}`, '#ffe27a', 20)
      fx.burst((bot.x + 0.5) * T, (bot.y + 0.5) * T, '#ffe27a', 34, { speed: 210 }); ctx.audio.play('win', { volume: 0.6 })
      fx.banner(cam * T + VW / 2, H * 0.3, ZONES[leg % ZONES.length].name, LINES[Math.min(leg, LINES.length - 1)], ZONES[leg % ZONES.length].lamp)
      const won = PAINT.find(p => p[2] === data.delivered)
      if (won) ctx.toast(`${won[0]} paint unlocked`)
      for (const k of lanes.keys()) if (k < cam - 3) lanes.delete(k)
    }
    function hit(kind) {
      if (dead) return
      lastHit = kind
      fx.shake(0.8); ctx.input.rumble(0.8, 160)
      fx.burst((bot.x + 0.5) * T, (bot.y + 0.5) * T, kind === 'splash' ? '#6fe0ff' : kind === 'laser' ? '#ff5fa8' : '#ffb648', 28)
      if (shields > 0 && kind !== 'chase') {
        shields--; ctx.audio.play('hit'); fx.word((bot.x + 0.5) * T, bot.y * T, 'Shield used', '#8fe9ff', 15)
        let x = Math.round(bot.x); while (laneAt(x).type !== 'deck' && laneAt(x).type !== 'pad') x-- // pushed back to safe deck (a hit can come in the middle of a hop)
        bot.x = x; bot.hop = null; queued = null
        bot.y = clamp(Math.round(bot.y), 0, ROWS - 1); while (laneAt(x).blocks.includes(bot.y)) bot.y = (bot.y + 1) % ROWS
        return
      }
      dead = 1; bot.hop = null; queued = null; ctx.audio.play('bighit', { volume: 0.7 })
    }
    function over() {
      playing = false; const best = record(data, ctx, score); ctx.save.commit(); ctx.audio.play('lose')
      const at = leg
      menus.show({ title: best ? 'New best!' : 'Courier down', stats: `${score} points, ${at} deliveries this run`, buttons: [
        at > 0 && { label: `Restart from pad ${at}`, primary: true, run: () => begin(at, 0) }, { label: at > 0 ? 'Start over' : 'Try again', primary: !at, run: () => begin(0, 0) }].filter(Boolean) })
    }
    function home() {
      playing = false
      const resume = data.diff === ctx.difficulty.id && data.legs > 0
      menus.show({
        title: 'Relay Run', text: 'The port has gone dark. Carry a power cell to each lit pad to bring it back. Tap to hop forward, swipe to move other ways. Jet, or press Space, to clear two lanes.',
        stats: `${bestLine(data, ctx)}${data.delivered ? ` · ${data.delivered} cells delivered` : ''}`,
        buttons: [
          resume && { label: `Continue from pad ${data.legs}`, primary: true, run: () => begin(data.legs, data.score || 0) },
          { label: 'New run', primary: !resume, run: () => begin(0, 0) },
          unlocked().length > 1 && { label: `Paint: ${paint()[0]}`, run: () => { const open = unlocked(); data.paint = open[(open.indexOf(paint()) + 1) % open.length][0]; ctx.save.commit(); home() } },
        ].filter(Boolean),
      })
    }

    let touch = null
    const fingers = gestures(ctx, {
      down: p => { touch = { ...p, done: false } },
      move: p => {
        if (!touch || touch.done || p.id !== touch.id || !playing) return
        const dx = p.x - touch.x, dy = p.y - touch.y
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return
        touch.done = true
        hop(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'))
      },
      up: p => { if (touch && !touch.done && playing && p.id === touch.id) hop('right'); touch = null },
    })

    let stick = ''
    function update(dt) {
      clock += dt; fx.update(dt); camPrev = cam
      if (!playing) return
      if (dead) { dead -= dt; if (dead <= 0) { dead = 0; over() } return }
      legTime += dt
      if (beaten(score)) { fx.word((bot.x + 0.5) * T, 60, 'New best!', '#ffe27a', 22); ctx.audio.play('power', { volume: 0.5 }) }
      fingers()
      squash -= dt
      if (__DEV__ && auto && !bot.hop && (autoWait -= dt) <= 0) autoHop()
      const sx = ctx.input.axis('x'), sy = ctx.input.axis('y')
      const lean = Math.max(Math.abs(sx), Math.abs(sy)) > 0.55 ? (Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? 'right' : 'left') : (sy > 0 ? 'down' : 'up')) : ''
      for (const n in HOPS) if (ctx.input.pressed(n) || (lean === n && stick !== n)) hop(n, ctx.input.down('jet'))
      stick = lean
      if (ctx.input.pressed('jet')) hop('right', true)
      if (bot.hop) {
        bot.hop.t += dt
        const h = bot.hop, k = Math.min(1, h.t / h.time)
        bot.x = lerp(h.fx, h.tx, k); bot.y = lerp(h.fy, h.ty, k)
        if (k >= 1) { land(); if (queued) { const q = queued; queued = null; hop(...q) } }
      }
      // hazards
      const x = Math.round(bot.x), l = laneAt(x), flying = bot.hop && bot.hop.jet
      if (!flying) {
        if (l.type === 'road' && l.items.some(it => { const y = itemY(l, it); return bot.y + 0.75 > y + 0.1 && bot.y + 0.25 < y + it.len - 0.1 })) hit('car')
        else if (l.type === 'rail') { const s = railState(l); if (s.train !== null && bot.y + 0.8 > s.train && bot.y + 0.2 < s.train + 8) hit('train') }
        else if (l.type === 'laser') { if (unsafe(l, Math.round(bot.y), clock)) hit('laser') }
        else if (l.type === 'water' && !bot.hop) {
          const on = l.items.find(it => { const y = itemY(l, it); return bot.y + 0.5 > y - 0.2 && bot.y + 0.5 < y + it.len + 0.2 })
          if (on) { bot.y += l.v * dt; if (bot.y < -0.6 || bot.y > ROWS - 0.4) hit('splash') } else hit('splash')
        }
      }
      // the camera and, on harder levels, the security wall behind you
      cam = Math.max(cam, lerp(cam, bot.x - 4, 0.12))
      if (bot.x - cam < 1) cam = Math.max(-1, bot.x - 1)
      if (mode.chase) {
        chase += dt * (mode.chase + Math.min(0.2, leg * 0.02)) * (bot.x > 2 ? 1 : 0)
        chase = Math.max(chase, bot.x - 9)
        if (bot.x < chase + 0.2 && !dead) hit('chase')
      }
    }

    // A cautious player for the tests: it looks at the lane ahead, waits for a gap, and steps round crates.
    function autoHop() {
      autoWait = 0.1
      const x = Math.round(bot.x), here = laneAt(x), next = laneAt(x + 1)
      const y = next.type === 'water' ? bot.y : clamp(Math.round(bot.y), 0, ROWS - 1)
      const clear = (l, row, from, to) => { for (let t = from; t <= to; t += 0.05) if (unsafe(l, row, clock + t)) return false; return true }
      if (next.type === 'deck' && next.blocks.includes(y)) return hop(y < ROWS / 2 ? 'down' : 'up')
      // on a hazard it must be able to stand a moment; on a pad it only has to land
      if (clear(next, y, 0.04, next.type === 'water' ? 0.2 : next.type === 'deck' || next.type === 'pad' ? 0.1 : 0.75)) return hop('right')
      if (here.type === 'water') { if (bot.y < 1 || bot.y > ROWS - 2) hop('left'); return }
      if (here.type !== 'deck' && here.type !== 'pad' && !clear(here, Math.round(bot.y), 0, 0.5)) { // not safe to wait here: sidestep, or go back
        for (const [name, d] of [['up', -1], ['down', 1]]) { const row = Math.round(bot.y) + d; if (row >= 0 && row < ROWS && clear(here, row, 0.05, 0.9)) return hop(name) }
        hop('left')
      }
    }

    function weather(g, zone, c) { // rain on the docks, spores, embers, snow, then wind over the bridge
      const kind = ((zone % ZONES.length) + ZONES.length) % ZONES.length
      const n = Math.round(70 * ctx.quality.particles)
      const [fall, drift, col] = [[520, -90, 'rgba(180,215,255,.45)'], [-18, 14, 'rgba(190,255,140,.75)'], [-70, 8, 'rgba(255,150,110,.8)'], [55, 22, 'rgba(255,255,255,.85)'], [6, -420, 'rgba(255,235,200,.3)']][kind]
      g.fillStyle = col
      for (let i = 0; i < (ctx.settings.reducedMotion ? 0 : n); i++) {
        const x = (((i * 137.5 + clock * drift * (0.6 + i % 5 * 0.2) - c * T * 0.3 + Math.sin(clock + i) * 9) % VW) + VW) % VW
        const y = (((i * 89.3 + clock * fall * (0.6 + i % 7 * 0.1)) % H) + H) % H
        if (kind === 0) g.fillRect(x, y, 1.2, Math.min(11, H - y))
        else if (kind === 4) g.fillRect(x, y, Math.min(18 + i % 4 * 6, VW - x), 1.2)
        else g.fillRect(x, y, 1.5 + i % 3, 1.5 + i % 3)
      }
    }
    function drone(g, x, y, len, hue, v) {
      const col = ['#ff6b5e', '#f2b93b', '#5fb8ff', '#c58bff'][hue], h = len * T - 6
      g.fillStyle = 'rgba(0,0,0,.45)'; roundRect(g, x + 10, y + 9, T - 10, h, 9); g.fill()
      roundRect(g, x + 5, y + 3, T - 10, h, 9); g.fillStyle = col; g.fill()
      const sh = g.createLinearGradient(x + 5, 0, x + T - 5, 0); sh.addColorStop(0, 'rgba(255,255,255,.4)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.4)')
      g.fillStyle = sh; g.fill()
      g.fillStyle = '#132033'; roundRect(g, x + 10, y + (v > 0 ? h - 16 : 8), T - 20, 11, 4); g.fill()
      if (len > 1.5) { g.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 3; k++) g.fillRect(x + 9, y + 16 + k * 14, T - 18, 8) }
      const front = v > 0 ? y + h + 3 : y + 3
      for (const dx of [12, T - 12]) glow(g, x + dx, front + (v > 0 ? 6 : -6), 13, '#fff3c0', 0.8)
    }
    function render(a) {
      const g = stage.g, [ox, oy] = fx.offset()
      stage.begin(ox, oy)
      const c = lerp(camPrev, cam, a)
      g.save(); g.beginPath(); g.rect(0, 0, VW, H); g.clip(); g.translate(-c * T, 0)
      for (let x = Math.floor(c); x <= c + VW / T + 1; x++) {
        const l = laneAt(x), px = x * T, z = ZONES[((Math.floor(x / LEG) % ZONES.length) + ZONES.length) % ZONES.length]
        if (l.type === 'deck' || l.type === 'pad') {
          g.fillStyle = x % 2 ? z.deck : z.deck2; g.fillRect(px, 0, T + 0.5, H)
          g.fillStyle = 'rgba(255,255,255,.07)'; for (let y = 0; y < ROWS; y++) { g.fillRect(px + 2, y * T + 2, T - 4, 1.5); g.fillRect(px + 5, y * T + 6, 2, 2); g.fillRect(px + T - 7, y * T + T - 8, 2, 2) }
          if (l.type === 'pad') {
            g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(px, 0, T, H)
            for (let y = 0; y < ROWS; y++) glow(g, px + T / 2, (y + 0.5) * T, 24, '#ffd76a', 0.3 + 0.25 * Math.sin(clock * 4 - y * 0.7))
            g.strokeStyle = '#ffd76a'; g.lineWidth = 2; g.strokeRect(px + 3, 3, T - 6, H - 6)
          }
        } else if (l.type === 'road') {
          g.fillStyle = z.road; g.fillRect(px, 0, T + 0.5, H)
          g.fillStyle = 'rgba(255,255,255,.2)'; for (let y = 8; y < H; y += 34) g.fillRect(px + T - 1.5, y, 2, 16)
        } else if (l.type === 'water') {
          g.fillStyle = z.water; g.fillRect(px, 0, T + 0.5, H)
          g.fillStyle = 'rgba(255,255,255,.18)'
          for (let k = 0; k < 7; k++) { const y = (((k * 61 + x * 29 + clock * l.v * 26) % H) + H) % H; g.fillRect(px + 6 + (k * 13) % 28, y, 3, 11) }
          for (const it of l.items) {
            const y = itemY(l, it) * T
            g.fillStyle = 'rgba(0,0,0,.35)'; roundRect(g, px + 8, y + 6, T - 8, it.len * T - 2, 8); g.fill()
            roundRect(g, px + 3, y + 1, T - 8, it.len * T - 2, 8); g.fillStyle = '#b8c4d6'; g.fill()
            g.fillStyle = '#8b97ad'; for (let k = 8; k < it.len * T - 10; k += 12) g.fillRect(px + 8, y + k, T - 18, 4)
            g.fillStyle = z.lamp; g.fillRect(px + 5, y + 4, T - 12, 2); g.fillRect(px + 5, y + it.len * T - 6, T - 12, 2)
          }
        } else if (l.type === 'laser') {
          g.fillStyle = '#161224'; g.fillRect(px, 0, T + 0.5, H)
          g.fillStyle = 'rgba(255,255,255,.05)'; for (let y = 0; y < ROWS; y++) g.fillRect(px + 3, y * T + 3, T - 6, T - 6)
          const s = laserState(l), y0 = s.from * T, y1 = s.to * T, mid = px + T / 2
          if (s.on) { // the burning half
            g.fillStyle = 'rgba(255,60,140,.22)'; g.fillRect(px, y0, T, y1 - y0)
            if (ctx.quality.bloom) for (let y = s.from; y < s.to; y++) glow(g, mid, (y + 0.5) * T, 30, '#ff3c8c', 0.55 + 0.2 * Math.sin(clock * 30 + y))
            g.fillStyle = '#ff7ab8'; g.fillRect(mid - 4, y0, 8, y1 - y0); g.fillStyle = '#fff'; g.fillRect(mid - 1.5, y0, 3, y1 - y0)
          } else { // charging: a thin line that thickens and blinks faster as the burn comes
            g.fillStyle = `rgba(255,120,180,${0.25 + 0.5 * s.k * (Math.sin(clock * (10 + s.k * 30)) > 0 ? 1 : 0.3)})`; g.fillRect(mid - 0.5 - s.k * 1.5, y0, 1 + s.k * 3, y1 - y0)
          }
          for (const y of [0, l.split * T, H]) { g.fillStyle = '#3b3550'; roundRect(g, mid - 9, clamp(y - 6, 0, H - 12), 18, 12, 4); g.fill(); g.fillStyle = '#ff7ab8'; g.fillRect(mid - 3, clamp(y - 2, 4, H - 8), 6, 4) }
        } else {
          g.fillStyle = '#12161f'; g.fillRect(px, 0, T + 0.5, H)
          g.fillStyle = '#4b5364'; for (let y = 4; y < H; y += 14) g.fillRect(px + 7, y, T - 14, 5)
          g.fillStyle = '#9aa6bd'; g.fillRect(px + 11, 0, 3, H); g.fillRect(px + T - 14, 0, 3, H)
          const s = railState(l)
          if (s.warn && Math.sin(clock * 22) > -0.2) { g.fillStyle = 'rgba(255,60,60,.28)'; g.fillRect(px, 0, T, H); for (let y = 0; y < ROWS; y += 2) glow(g, px + T / 2, (y + 0.5) * T, 20, '#ff4040', 0.8) }
        }
      }
      // things standing on the lanes
      for (let x = Math.floor(c) - 1; x <= c + VW / T + 1; x++) {
        const l = laneAt(x), px = x * T
        for (const y of l.blocks) { // stacked crates
          const py = y * T
          g.fillStyle = 'rgba(0,0,0,.4)'; roundRect(g, px + 11, py + 12, 32, 30, 5); g.fill()
          roundRect(g, px + 5, py + 5, 33, 33, 5); g.fillStyle = '#8a6a48'; g.fill()
          g.fillStyle = '#a9855c'; roundRect(g, px + 7, py + 3, 29, 29, 4); g.fill()
          g.strokeStyle = '#6d5036'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(px + 10, py + 6); g.lineTo(px + 33, py + 29); g.moveTo(px + 33, py + 6); g.lineTo(px + 10, py + 29); g.stroke()
        }
        if (l.pickup >= 0) {
          const cx = px + T / 2, cy = (l.pickup + 0.5) * T + Math.sin(clock * 4 + x) * 3
          glow(g, cx, cy, 22, '#8fe9ff', 0.8); roundRect(g, cx - 6, cy - 10, 12, 20, 3); g.fillStyle = '#dff8ff'; g.fill(); g.fillStyle = '#2aa9d8'; g.fillRect(cx - 4, cy - 3, 8, 10)
        }
        if (l.chip >= 0) { // a data chip
          const cx = px + T / 2, cy = (l.chip + 0.5) * T + Math.sin(clock * 5 + x * 2) * 2, turn = Math.abs(Math.cos(clock * 3 + x))
          glow(g, cx, cy, 13, '#7dff6a', 0.6)
          g.fillStyle = '#1d5a2a'; roundRect(g, cx - 6 * turn - 1, cy - 7, 12 * turn + 2, 14, 2); g.fill()
          g.fillStyle = '#b7ff9a'; roundRect(g, cx - 4.5 * turn, cy - 5, 9 * turn, 10, 1.5); g.fill()
        }
        if (l.type === 'road') for (const it of l.items) { const y = itemY(l, it); if (y < ROWS && y + it.len > 0) drone(g, px, y * T, it.len, it.hue, l.v) }
      }
      // the courier
      if (dead === 0 || dead > 0.6) {
        const h = bot.hop, k = h ? Math.min(1, h.t / h.time) : 0, lift = h ? Math.sin(k * Math.PI) * (h.jet ? 26 : 9) : Math.sin(clock * 5) * 1
        const x = (bot.x + 0.5) * T, y = (bot.y + 0.5) * T
        g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(x + 3, y + 14, 14 - lift * 0.2, 6, 0, 0, 7); g.fill()
        const by = y - lift, sq = Math.max(0, squash) / 0.14 * 0.22 - (h ? Math.sin(k * Math.PI) * 0.12 : 0) // stretch in the air, squash on landing
        g.save(); g.translate(x, by + 17); g.scale(1 + sq, 1 - sq); g.translate(-x, -by - 17)
        if (h && h.jet) { glow(g, x - 6, by + 18, 18, '#8fe9ff', 1); glow(g, x + 6, by + 18, 18, '#8fe9ff', 1) }
        g.fillStyle = '#2b3348'; roundRect(g, x - 12, by + 9, 9, 8, 3); g.fill(); roundRect(g, x + 3, by + 9, 9, 8, 3); g.fill()
        roundRect(g, x - 14, by - 7, 28, 20, 8); g.fillStyle = '#f1f4fa'; g.fill()
        g.fillStyle = '#c6cede'; g.fillRect(x - 14, by + 5, 28, 4)
        roundRect(g, x - 11, by - 19, 22, 15, 6); g.fillStyle = paint()[1]; g.fill()
        g.fillStyle = '#10182a'; roundRect(g, x - 7 + bot.face * 2, by - 15, 14, 7, 3); g.fill()
        const blink = Math.sin(clock * 1.7) > 0.98 ? 1 : 4
        g.fillStyle = '#7ff5ff'; g.fillRect(x - 4 + bot.face * 3, by - 13.5, 3, blink); g.fillRect(x + 2 + bot.face * 3, by - 13.5, 3, blink)
        g.strokeStyle = '#2b3348'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, by - 19); g.lineTo(x, by - 26); g.stroke(); glow(g, x, by - 27, 9, '#ffd76a', 0.9)
        roundRect(g, x - 5, by - 3, 10, 12, 2); g.fillStyle = '#ffd76a'; g.fill()
        if (shields > 0) { g.strokeStyle = 'rgba(143,233,255,.7)'; g.lineWidth = 2; g.beginPath(); g.arc(x, by - 4, 24, 0, 7); g.stroke() }
        g.restore()
      }
      // trains pass over everything
      for (let x = Math.floor(c) - 1; x <= c + VW / T + 1; x++) {
        const l = laneAt(x)
        if (l.type !== 'rail') continue
        const s = railState(l)
        if (s.train === null) continue
        for (let k = 0; k < 4; k++) {
          const y = (s.train + k * 2) * T
          roundRect(g, x * T + 3, y + 2, T - 6, 2 * T - 4, 10); g.fillStyle = '#d7deec'; g.fill()
          g.fillStyle = '#ff5f6d'; g.fillRect(x * T + 3, y + T - 5, T - 6, 10)
          g.fillStyle = '#20304f'; g.fillRect(x * T + 9, y + 10, T - 18, 22); g.fillRect(x * T + 9, y + T + 12, T - 18, 22)
        }
        glow(g, x * T + T / 2, (s.train + (l.v > 0 ? 8 : 0)) * T, 46, '#ffffff', 0.8)
      }
      if (mode.chase && chase > c - 2) {
        const wx = chase * T
        const gr = g.createLinearGradient(wx - 90, 0, wx, 0); gr.addColorStop(0, 'rgba(255,40,90,.55)'); gr.addColorStop(1, 'rgba(255,40,90,.12)')
        g.fillStyle = gr; g.fillRect(wx - 90, 0, 90, H); g.fillStyle = '#ff4d78'; g.fillRect(wx - 3, 0, 3, H)
        for (let y = 0; y < ROWS; y++) glow(g, wx, (y + (clock * 2) % 1) * T, 14, '#ff4d78', 0.7)
      }
      g.restore()
      weather(g, Math.floor((c + 4) / LEG), c)
      g.save(); g.translate(-c * T, 0)
      fx.draw(g)
      g.restore()
      const next = (leg + 1) * LEG - Math.round(bot.x)
      hud.set([['Score', score], ['Next pad', Math.max(0, next)], ['Jets', '▮'.repeat(jets) || '0'], ...(mode.shields ? [['Shield', shields ? '●' : '–']] : [])])
    }

    leg = data.legs; reset(); home()
    // for the tests: a cautious player, and a look at how the port is laid out
    if (__DEV__) ctx.canvas.dev = {
      auto(on) { auto = on }, begin(n) { menus.close(); ctx.setControls('play'); begin(n, 0) },
      lanes(from, to) { const out = []; for (let x = from; x < to; x++) { const l = laneAt(x); out.push({ type: l.type, blocks: l.blocks, chip: l.chip, pickup: l.pickup, pads: l.items.length, split: l.split }) } return out },
      get: () => ({ leg, score, playing, dead, shields, lastHit, x: bot.x, y: bot.y, chips, delivered: data.delivered }),
    }
    return {
      update, render,
      resize: v => stage.resize(v), setQuality() {}, destroy() { menus.close() },
      pauseItems: () => [{ label: 'Restart from last pad', run: () => { menus.close(); ctx.setControls('play'); begin(leg, 0) } }],
    }
  },
}
