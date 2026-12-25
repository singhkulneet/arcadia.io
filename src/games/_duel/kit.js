// Shared frame for the two-player same-screen games: the table-to-screen mapping, multi-touch,
// keyboard and controllers, match flow (menu, countdown, point, winner), text that faces each
// player, particles and the saved record. A game supplies only its rules and drawing.
// Alone there are two ways to play the computer: a single match at the chosen difficulty, and the
// rival ladder, five named opponents who get better one after another, with a cup for beating them all.
//
// Table space is `w` long by `h` short. Player 0 sits at the x = 0 end, player 1 at the x = w end.
// A screen held sideways shows the table as is (player 0 left); held upright it is turned so that
// player 0 is at the bottom.

export const COLORS = [
  { main: '#35d6ff', deep: '#0a6fa8', soft: 'rgba(53,214,255,.35)', name: 'Blue' },
  { main: '#ff5d7a', deep: '#a81f45', soft: 'rgba(255,93,122,.35)', name: 'Red' },
]
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const rand = (a, b) => a + Math.random() * (b - a)
export const font = (px, bold = true) => `${bold ? 700 : 400} ${px}px B612, system-ui, sans-serif`

export const duelControls = () => ({
  sets: {
    menu: { ui: true },
    play: {
      touches: true, // without this the shell reports no fingers at all
      actions: {
        p1a: { label: 'Blue action', keys: ['Space', 'KeyF'], pad: ['A', 'RT'] },
        p1b: { label: 'Blue second', keys: ['KeyG', 'ShiftLeft'], pad: ['B'] },
        p2a: { label: 'Red action', keys: ['Enter', 'Slash'], pad2: ['A', 'RT'] },
        p2b: { label: 'Red second', keys: ['Period', 'ShiftRight'], pad2: ['B'] },
      },
      axes: {
        p1x: { label: 'Blue left right', neg: ['KeyA'], pos: ['KeyD'], pad: 'LX' },
        p1y: { label: 'Blue up down', neg: ['KeyW'], pos: ['KeyS'], pad: 'LY' },
        p2x: { label: 'Red left right', neg: ['ArrowLeft'], pos: ['ArrowRight'], pad2: 'LX' },
        p2y: { label: 'Red up down', neg: ['ArrowUp'], pos: ['ArrowDown'], pad2: 'LY' },
      },
    },
  },
  start: 'menu',
})

export const duelSave = () => ({ friendMatches: 0, friendWins: [0, 0], cpuWins: [0, 0, 0], cpuLosses: 0, streak: 0, best: 0, rung: 0, cups: 0 })

export const RUNGS = 5
const RIVALS = ['The Newcomer', 'The Regular', 'The Sharp One', 'The Veteran', 'The Champion']
/** How good the computer is, 0 (Fun) to 2 (Brutal). Each rival on the ladder is a notch above the last, starting below the chosen difficulty's own level. */
export const rivalSkill = (t, rung) => clamp(t * 0.6 + rung * 0.2, 0, 2)
/** Reads three tuned rows (Fun, Hard, Brutal), or three numbers, at a skill between 0 and 2. Numbers are blended; names and on/off values change at each whole step. */
export function atSkill(rows, t) {
  const i = Math.min(1, Math.floor(t)), f = t - i
  const num = (a, b, whole) => { const v = a + (b - a) * f; return whole ? Math.round(v) : v }
  if (typeof rows[0] === 'number') return num(rows[i], rows[i + 1], rows.every(Number.isInteger))
  const out = {}
  for (const k in rows[0]) out[k] = typeof rows[0][k] === 'number' ? num(rows[i][k], rows[i + 1][k], rows.every(r => Number.isInteger(r[k]))) : rows[f < 1 ? i : i + 1][k]
  return out
}

export function describeDuel(d) {
  const solo = d.cpuWins.reduce((a, b) => a + b, 0)
  return `${solo} wins vs computer, ${d.friendMatches} two-player matches`
}

/** A soft round light, drawn once and then stamped, which is far cheaper than shadowBlur every frame. */
export function glowSprite(color, size = 128) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d'), r = size / 2
  const grad = g.createRadialGradient(r, r, 0, r, r, r)
  grad.addColorStop(0, color); grad.addColorStop(0.35, color + '88'); grad.addColorStop(1, color + '00')
  g.fillStyle = grad; g.fillRect(0, 0, size, size)
  return c
}

const CSS = `
.duel-menu{position:absolute;inset:0;display:grid;place-items:center;padding:calc(var(--st) + 10px) calc(var(--sr) + 10px) calc(var(--sb) + 20px) calc(var(--sl) + 10px);background:rgba(7,10,18,.62);pointer-events:auto;overflow:auto}
.duel-card{display:grid;gap:10px;width:min(440px,100%);text-align:center}
.duel-card h2{margin:0;font-size:clamp(24px,7vh,40px)}
.duel-card p{margin:0;color:#b9c4d8;font-size:14px;line-height:1.4}
.duel-row{display:flex;gap:10px}.duel-row>button{flex:1}
.duel-end{position:absolute;pointer-events:auto;display:grid;gap:8px;justify-items:center;text-align:center;width:min(250px,42vw)}
.duel-end h2{margin:0;font-size:30px;text-shadow:0 2px 10px #000}.duel-end p{margin:0;text-shadow:0 1px 6px #000}
.duel-end button{width:100%}
`

/**
 * spec: { title, how: { touch, keys }, table: { w, h }, toWin, build(kit) -> game }
 * game: { reset(starter), update(dt), draw(g, alpha), background(g), down/move/up(player, pointer), tick(dt), destroy() }
 */
export function createDuel(ctx, spec) {
  const g = ctx.canvas.getContext('2d', { alpha: false })
  const W = spec.table.w, H = spec.table.h
  const style = document.createElement('style'); style.textContent = CSS
  const overlay = document.createElement('div')
  ctx.ui.append(style, overlay)

  let view = ctx.view, quality = ctx.quality
  let rotated = false, scale = 1, ox = 0, oy = 0
  const bg = document.createElement('canvas')
  const pointers = new Map()
  let particles = [], shake = 0, time = 0
  let phase = 'menu', clock = 0, pointText = '', pointColor = '#fff', starter = 0, winner = 0, lastCount = 0

  const kit = {
    ctx, W, H, scores: [0, 0], solo: true, ladder: false,
    get quality() { return quality },
    get phase() { return phase },
    get time() { return time },
    get level() { return ctx.difficulty.level },
    /** How good the computer is right now, 0 to 2: the chosen difficulty, or the ladder rival's own level. */
    get skill() { return kit.ladder ? rivalSkill(ctx.difficulty.t, rung()) : ctx.difficulty.t },
    /** 0, 1 or 2: which set of tricks the computer may use. */
    get tier() { return Math.min(2, Math.floor(kit.skill + 1e-9)) },
    /** The computer's tuning for this match, from three rows or three numbers. */
    cpu: rows => atSkill(rows, kit.skill),
    /** True when the screen is held upright, so the table is turned. */
    get rotated() { return rotated },
    /** True when two people face each other over a touchscreen, so text must face each end. */
    get facing() { return !kit.solo && ctx.input.device === 'touch' },
    isCpu: p => kit.solo && p === 1,
    pointersOf: p => [...pointers.values()].filter(v => v.player === p),

    /** Screen CSS pixels to table units. */
    toTable(sx, sy) {
      const x = (sx - ox) / scale, y = (sy - oy) / scale
      return rotated ? { x: W - y, y: x } : { x, y }
    },
    /** Which way player p is pushing, as a table vector. In solo play both key sets drive the one person. */
    stick(p) {
      const i = ctx.input
      let x = i.axis(p ? 'p2x' : 'p1x'), y = i.axis(p ? 'p2y' : 'p1y')
      if (kit.solo && p === 0) { x = clamp(x + i.axis('p2x'), -1, 1); y = clamp(y + i.axis('p2y'), -1, 1) }
      return rotated ? { x: -y, y: x } : { x, y }
    },
    pressed(p, which = 'a') {
      const i = ctx.input
      return i.pressed(`p${p + 1}${which}`) || (kit.solo && p === 0 && i.pressed('p2' + which))
    },
    down(p, which = 'a') {
      const i = ctx.input
      return i.down(`p${p + 1}${which}`) || (kit.solo && p === 0 && i.down('p2' + which))
    },

    /** Draws with +y pointing toward player p's side of the table, so their text reads upright. */
    faced(x, y, p, draw) {
      g.save()
      g.translate(x, y)
      if (kit.facing) g.rotate(p ? -Math.PI / 2 : Math.PI / 2)
      else if (rotated) g.rotate(Math.PI / 2)
      draw(g)
      g.restore()
    },
    text(str, x, y, p, size, color = '#fff') {
      kit.faced(x, y, p, () => {
        g.font = font(size); g.textAlign = 'center'; g.textBaseline = 'middle'
        g.lineWidth = size * 0.14; g.strokeStyle = 'rgba(5,8,14,.75)'; g.lineJoin = 'round'
        g.strokeText(str, 0, 0); g.fillStyle = color; g.fillText(str, 0, 0)
      })
    },
    /** A message both players can read: one copy each when they face each other, one in the middle if not. */
    announce(str, size, color, sub) {
      const at = kit.facing ? [[W * 0.33, H / 2, 0], [W * 0.67, H / 2, 1]] : [[W / 2, H / 2, 0]]
      for (const [x, y, p] of at) kit.faced(x, y, p, () => {
        g.font = font(size); g.textAlign = 'center'; g.textBaseline = 'middle'
        g.lineWidth = size * 0.14; g.strokeStyle = 'rgba(5,8,14,.8)'; g.lineJoin = 'round'
        g.strokeText(str, 0, 0); g.fillStyle = color || '#fff'; g.fillText(str, 0, 0)
        if (sub) { g.font = font(size * 0.34); g.strokeText(sub, 0, size * 0.75); g.fillStyle = '#dce6f8'; g.fillText(sub, 0, size * 0.75) }
      })
    },

    burst(x, y, color, n = 24, speed = 500, size = 9, life = 0.6) {
      n = Math.round(n * quality.particles)
      for (let i = 0; i < n && particles.length < 260; i++) {
        const a = rand(0, Math.PI * 2), v = rand(0.25, 1) * speed
        particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: life * rand(0.5, 1), life, size: size * rand(0.5, 1.3), color })
      }
    },
    shake(amount) { if (!ctx.settings.reducedMotion) shake = Math.max(shake, amount) },

    /** Player p takes a point. */
    score(p, text = 'Point!') {
      if (phase !== 'play') return
      kit.scores[p]++
      pointText = text; pointColor = COLORS[p].main; phase = 'point'; clock = 1.5; starter = 1 - p
      ctx.audio.play('coin'); ctx.audio.play('power', { volume: 0.7 }); ctx.input.rumble(0.8, 160)
      if (kit.scores[p] >= spec.toWin) { winner = p; clock = 1.3 }
    },
  }

  const rung = () => clamp(ctx.save.data.rung || 0, 0, RUNGS - 1)
  const rival = () => (spec.rivals || RIVALS)[rung()]
  let wonCup = false, beat = ''

  const game = spec.build(kit)

  function layout() {
    rotated = view.h > view.w
    const long = rotated ? view.h : view.w, short = rotated ? view.w : view.h
    scale = Math.min((long - 16) / W, (short - (rotated ? 12 : 40)) / H) // the version line sits under menus
    const sw = (rotated ? H : W) * scale, sh = (rotated ? W : H) * scale
    ox = (view.w - sw) / 2; oy = (view.h - sh) / 2
    ctx.canvas.width = Math.round(view.w * view.dpr); ctx.canvas.height = Math.round(view.h * view.dpr)
    paintBackground()
  }
  function tableTransform(c, dx = 0, dy = 0) {
    const d = view.dpr, s = scale * d
    if (rotated) c.setTransform(0, -s, s, 0, (ox + dx) * d, (oy + W * scale + dy) * d)
    else c.setTransform(s, 0, 0, s, (ox + dx) * d, (oy + dy) * d)
  }
  /** Everything that never moves is painted once per size, then copied each frame. */
  function paintBackground() {
    bg.width = ctx.canvas.width; bg.height = ctx.canvas.height
    const c = bg.getContext('2d')
    const grad = c.createRadialGradient(bg.width / 2, bg.height / 2, 0, bg.width / 2, bg.height / 2, Math.hypot(bg.width, bg.height) / 2)
    grad.addColorStop(0, '#1a2440'); grad.addColorStop(1, '#05070d')
    c.fillStyle = grad; c.fillRect(0, 0, bg.width, bg.height)
    tableTransform(c)
    game.background(c)
  }

  // ---- menus
  function screen(title, lines, buttons) {
    ctx.setControls('menu')
    const box = document.createElement('div'); box.className = 'duel-menu'
    const card = document.createElement('div'); card.className = 'duel-card'
    const el = (tag, text) => { const n = document.createElement(tag); n.textContent = text; return n }
    card.append(el('h2', title), ...lines.filter(Boolean).map(t => el('p', t)), ...buttons)
    box.append(card); overlay.replaceChildren(box)
    const first = card.querySelector('button.primary')
    if (first && ctx.input.device !== 'touch') first.focus()
  }
  function button(label, onclick, primary) {
    const b = document.createElement('button')
    if (primary) b.className = 'primary'
    b.textContent = label
    b.onclick = () => { ctx.audio.play('click'); onclick() }
    return b
  }
  function menu() {
    phase = 'menu'; pointers.clear(); kit.scores = [0, 0]; kit.solo = true; kit.ladder = false
    game.reset(0)
    const d = ctx.save.data
    const how = ctx.input.device === 'touch' ? spec.how.touch : spec.how.keys
    const record = d.friendMatches || d.cpuLosses || d.cpuWins.some(Boolean) ? `Against the computer: ${d.cpuWins.reduce((a, b) => a + b, 0)} won, ${d.cpuLosses} lost, best run ${d.best}${d.cups ? `, ${d.cups} ${d.cups === 1 ? 'cup' : 'cups'}` : ''}. Two players: Blue ${d.friendWins[0]}, Red ${d.friendWins[1]}.` : ''
    const row = document.createElement('div'); row.className = 'duel-row'
    row.append(button(`Play the computer (${ctx.difficulty.label})`, () => begin(true)), button('Two players', () => begin(false)))
    screen(spec.title, [how, record], [
      button(`Rival ${rung() + 1} of ${RUNGS}: ${rival()}`, () => begin(true, true), true),
      row,
    ])
  }
  function begin(solo, ladder = false) {
    kit.solo = solo; kit.ladder = solo && ladder; kit.scores = [0, 0]; starter = 0; particles = []; wonCup = false
    overlay.replaceChildren()
    ctx.setControls('play')
    countdown()
  }
  function countdown() {
    phase = 'ready'; clock = kit.scores[0] + kit.scores[1] ? 0.9 : 2.1; lastCount = 0
    game.reset(starter)
    // A thumb that stayed down between points carries on working.
    for (const v of pointers.values()) { v.sx = v.x; v.sy = v.y; if (game.down) game.down(v.player, v) }
  }
  function finish() {
    phase = 'over'; clock = 0; pointers.clear()
    const d = ctx.save.data
    beat = kit.ladder ? rival() : ''
    if (kit.solo) {
      if (winner === 0) { d.cpuWins[kit.level]++; d.streak++; d.best = Math.max(d.best, d.streak) } else { d.cpuLosses++; d.streak = 0 }
      if (kit.ladder && winner === 0) { // up a rung, or the cup and back to the bottom for another go
        d.rung = rung() + 1
        if (d.rung >= RUNGS) { d.rung = 0; d.cups = (d.cups || 0) + 1; wonCup = true }
      }
    } else { d.friendMatches++; d.friendWins[winner]++ }
    ctx.save.commit()
    ctx.audio.play(kit.solo && winner === 1 ? 'lose' : 'win')
    ctx.setControls('menu')
    // Rematch buttons at each end when two people face each other, one set in the middle otherwise.
    const ends = kit.facing ? [0, 1] : [null]
    overlay.replaceChildren(...ends.map(p => {
      const box = document.createElement('div'); box.className = 'duel-end'
      const head = document.createElement('h2')
      head.textContent = p === null ? (kit.solo ? (winner === 0 ? (wonCup ? 'The cup is yours!' : 'You win!') : `${beat || 'Computer'} wins`) : `${COLORS[winner].name} wins!`) : p === winner ? 'You win!' : 'You lose'
      head.style.color = COLORS[winner].main
      const sc = document.createElement('p'); sc.textContent = p === 1 ? `${kit.scores[1]} : ${kit.scores[0]}` : `${kit.scores[0]} : ${kit.scores[1]}`
      if (kit.ladder) sc.textContent += winner === 0 ? (wonCup ? ` · all ${RUNGS} rivals beaten` : ` · ${beat} is beaten`) : ` · rival ${rung() + 1} of ${RUNGS}`
      const again = button(kit.ladder ? (winner === 0 ? (wonCup ? 'Defend the cup' : `Next: ${rival()}`) : 'Try again') : 'Play again', () => begin(kit.solo, kit.ladder), true)
      box.append(head, sc, again, button('Change players', menu))
      return box
    }))
    placeEnds()
    if (ctx.input.device !== 'touch') overlay.querySelector('button.primary').focus()
  }

  // The winner's buttons are placed in screen pixels, so this runs again after a turn or resize.
  function placeEnds() {
    const boxes = [...overlay.children]
    boxes.forEach((box, i) => {
      const p = boxes.length === 1 ? null : i
      const tx = p === null ? W / 2 : p === 0 ? W * 0.27 : W * 0.73
      const turn = p === null ? 0 : (p === 0 ? 90 : -90) - (rotated ? 90 : 0)
      box.style.left = ox + (rotated ? H / 2 : tx) * scale + 'px'
      box.style.top = oy + (rotated ? W - tx : H / 2) * scale + 'px'
      box.style.transform = `translate(-50%,-50%) rotate(${turn}deg)`
    })
  }

  // ---- fingers (and the mouse, which counts as one), as the shell reports them
  function fingers() {
    const live = phase === 'play' || phase === 'ready' || phase === 'point'
    const seen = new Set()
    for (const t of ctx.input.touches) {
      seen.add(t.id)
      const at = kit.toTable(t.x, t.y)
      let v = pointers.get(t.id)
      if (t.fresh && live) {
        const player = kit.solo ? 0 : at.x < W / 2 ? 0 : 1
        v = { id: t.id, player, x: at.x, y: at.y, sx: at.x, sy: at.y, mouse: ctx.input.device !== 'touch' }
        pointers.set(t.id, v)
        if (game.down) game.down(player, v)
      } else if (v) {
        Object.assign(v, at)
        if (game.move) game.move(v.player, v)
      }
      if (t.up && v) { pointers.delete(t.id); if (game.up) game.up(v.player, v, false) }
    }
    // A finger the shell has forgotten, after a pause for example, is let go.
    for (const [id, v] of pointers) if (!seen.has(id)) { pointers.delete(id); if (game.up) game.up(v.player, v, true) }
  }

  menu()

  return {
    kit, game,
    update(dt) {
      time += dt
      fingers()
      shake = Math.max(0, shake - dt * 60)
      for (const p of particles) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.93; p.vy *= 0.93 }
      particles = particles.filter(p => p.t > 0)
      if (game.tick) game.tick(dt)
      if (phase === 'ready') {
        clock -= dt
        const n = Math.ceil(clock / 0.7)
        if (n !== lastCount && n > 0) { lastCount = n; ctx.audio.play('countdown', { volume: 0.6 }) }
        if (clock <= 0) { phase = 'play'; clock = 0.6; ctx.audio.play('go', { volume: 0.5 }) }
      } else if (phase === 'play') { clock = Math.max(0, clock - dt); game.update(dt) }
      else if (phase === 'point') {
        clock -= dt
        if (game.coast) game.coast(dt)
        if (clock <= 0) { if (kit.scores[winner] >= spec.toWin) finish(); else countdown() }
      }
    },
    render(alpha) {
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.drawImage(bg, 0, 0)
      const s = shake > 0 ? shake * scale : 0
      tableTransform(g, s ? rand(-s, s) : 0, s ? rand(-s, s) : 0)
      game.draw(g, phase === 'play' ? alpha : 1)
      for (const p of particles) {
        g.globalAlpha = clamp(p.t / p.life * 1.6, 0, 1); g.fillStyle = p.color
        g.beginPath(); g.arc(p.x, p.y, p.size * (0.4 + p.t / p.life * 0.6), 0, 7); g.fill()
      }
      g.globalAlpha = 1
      if (phase === 'over') { g.fillStyle = 'rgba(5,8,14,.55)'; g.fillRect(0, 0, W, H) }
      if (phase === 'ready') kit.announce(clock > 0.01 && Math.ceil(clock / 0.7) <= 3 ? String(Math.ceil(clock / 0.7)) : '', 150, '#fff', kit.scores[0] + kit.scores[1] ? '' : kit.ladder ? `${rival()} · first to ${spec.toWin}` : `First to ${spec.toWin}`)
      else if (phase === 'play' && clock > 0 && game.go !== false) { g.globalAlpha = clock / 0.6; kit.announce('Go!', 130); g.globalAlpha = 1 }
      else if (phase === 'point') kit.announce(pointText, 110, pointColor)
    },
    resize(v) { view = v; layout(); if (phase === 'over') placeEnds() },
    setQuality(q) { quality = q },
    pause() { for (const v of pointers.values()) if (game.up) game.up(v.player, v, true); pointers.clear() },
    pauseItems: () => phase === 'menu' ? [] : [
      { label: 'Restart match', run: () => begin(kit.solo, kit.ladder) },
      { label: 'Change players', run: menu },
    ],
    destroy() { if (game.destroy) game.destroy(); overlay.remove(); style.remove() },
  }
}
