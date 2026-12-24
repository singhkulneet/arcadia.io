// Shared by the four small classics (shardfall, glowtail, keystone, relay-run): canvas fitting, glow,
// particles, popups, shake, pointer gestures, the in-game menu and the score bar.
import { h } from '../../shell/dom.js'

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const lerp = (a, b, t) => a + (b - a) * t
export const rng = seed => { let s = (seed % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647 }

export const offscreen = (w, h_) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h_)); return c }

export function roundRect(g, x, y, w, h_, r) { g.beginPath(); g.roundRect(x, y, w, h_, r) }

/** A 2D canvas that shows a logical w×h board as large as the safe area allows, below a top bar. */
export function createStage(ctx, w, h_, { top = 40, bottom = 6, side = 8, paint }) {
  const g = ctx.canvas.getContext('2d', { alpha: false })
  const probe = h('div')
  probe.style.cssText = 'position:absolute;visibility:hidden;padding:var(--st) var(--sr) var(--sb) var(--sl)'
  ctx.ui.append(probe)
  const stage = { g, s: 1, ox: 0, oy: 0, dpr: 1, view: ctx.view, back: null, w: typeof w === 'function' ? 1 : w, h: h_, pad: 0 }
  stage.resize = view => {
    stage.view = view
    if (typeof w === 'function') { const d = w(view); stage.w = d.w; stage.h = d.h; stage.pad = d.bottom || 0 }
    const cs = getComputedStyle(probe), n = k => parseFloat(cs[k]) || 0
    const l = n('paddingLeft') + side, r = n('paddingRight') + side, t = n('paddingTop') + top, b = n('paddingBottom') + bottom + (stage.pad || 0)
    const aw = view.w - l - r, ah = view.h - t - b
    stage.s = Math.max(0.1, Math.min(aw / stage.w, ah / stage.h))
    stage.ox = l + (aw - stage.w * stage.s) / 2
    stage.oy = t + (ah - stage.h * stage.s) / 2
    stage.dpr = view.dpr
    ctx.canvas.width = Math.round(view.w * view.dpr); ctx.canvas.height = Math.round(view.h * view.dpr)
    stage.repaint()
  }
  // The scenery is drawn once into its own canvas, so each frame only copies it.
  stage.repaint = () => {
    const c = stage.back = offscreen(ctx.canvas.width, ctx.canvas.height), b = c.getContext('2d')
    b.setTransform(stage.dpr, 0, 0, stage.dpr, 0, 0)
    paint(b, stage.view, stage)
  }
  /** Draws the scenery, then leaves the canvas in board coordinates. */
  stage.begin = (dx = 0, dy = 0) => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'
    g.drawImage(stage.back, 0, 0)
    const k = stage.s * stage.dpr
    g.setTransform(k, 0, 0, k, (stage.ox + dx * stage.s) * stage.dpr, (stage.oy + dy * stage.s) * stage.dpr)
  }
  return stage
}

const sprites = new Map()
function glowSprite(color) {
  let c = sprites.get(color)
  if (!c) {
    c = offscreen(64, 64)
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, color); gr.addColorStop(0.35, color + '66'); gr.addColorStop(1, color + '00')
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
    sprites.set(color, c)
  }
  return c
}
/** color must be #rrggbb. */
export function glow(g, x, y, r, color, alpha = 1) {
  const op = g.globalCompositeOperation, a = g.globalAlpha
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * alpha
  g.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2)
  g.globalCompositeOperation = op; g.globalAlpha = a
}

/** Sparks, shards, floating scores and screen shake. */
export function createFx(ctx) {
  const parts = [], words = []
  let trauma = 0, time = 0, banner = null
  return {
    burst(x, y, color, n = 14, { speed = 140, grav = 260, size = 3.5, life = 0.7 } = {}) {
      n = Math.round(n * ctx.quality.particles)
      for (let i = 0; i < n && parts.length < 420; i++) {
        const a = Math.random() * 6.283, v = speed * (0.25 + Math.random() * 0.75)
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: life * (0.5 + Math.random() * 0.5), life, size: size * (0.5 + Math.random()), color, grav, rot: Math.random() * 6.283, spin: (Math.random() - 0.5) * 12 })
      }
    },
    /** A title that sweeps in across the board, for the start of a level. */
    banner(x, y, title, sub = '', color = '#ffe08a') { banner = { x, y, title, sub, color, t: 0 } },
    /** Falling paper for a win. */
    confetti(w) { for (let i = 0; i < 5; i++) this.burst(w * (i + 0.5) / 5, 40, ['#ff6fae', '#ffd34d', '#63e6a2', '#4fd8ff', '#a57bff'][i], 22, { speed: 190, grav: 180, life: 1.8, size: 4.5 }) },
    word(x, y, text, color = '#ffffff', size = 16) { words.push({ x, y, text, color, size, t: 1 }) },
    shake(a) { if (!ctx.settings.reducedMotion) trauma = Math.min(1, trauma + a) },
    update(dt) {
      time += dt; trauma = Math.max(0, trauma - dt * 2.4)
      if (banner && (banner.t += dt) > 1.8) banner = null
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]
        p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; p.vx *= 0.98; p.rot += p.spin * dt
        if (p.t <= 0) parts.splice(i, 1)
      }
      for (let i = words.length - 1; i >= 0; i--) { const w = words[i]; w.t -= dt * 1.1; w.y -= dt * 30; if (w.t <= 0) words.splice(i, 1) }
    },
    offset() { const a = trauma * trauma * 9; return [Math.sin(time * 71) * a, Math.cos(time * 89) * a] },
    draw(g) {
      for (const p of parts) {
        const k = p.t / p.life
        g.globalAlpha = Math.min(1, k * 1.6); g.fillStyle = p.color
        const s = p.size * (0.4 + k * 0.6), c = Math.cos(p.rot) * s, d = Math.sin(p.rot) * s
        g.beginPath(); g.moveTo(p.x + c, p.y + d); g.lineTo(p.x - d * 0.6, p.y + c * 0.6); g.lineTo(p.x - c, p.y - d); g.fill()
        if (ctx.quality.bloom && p.size > 3) glow(g, p.x, p.y, s * 2.6, p.color, k * 0.5)
      }
      g.globalAlpha = 1
      g.textAlign = 'center'; g.textBaseline = 'middle'
      for (const w of words) {
        g.globalAlpha = Math.min(1, w.t * 2)
        g.font = `700 ${w.size * (1 + Math.max(0, w.t - 0.8))}px B612, sans-serif`
        g.lineWidth = 3.5; g.strokeStyle = 'rgba(0,0,0,.65)'; g.strokeText(w.text, w.x, w.y)
        g.fillStyle = w.color; g.fillText(w.text, w.x, w.y)
      }
      if (banner) {
        const { x, y, title, sub, color, t } = banner
        const slide = ctx.settings.reducedMotion ? 0 : Math.max(0, 1 - t / 0.25) ** 3 * -220 + Math.max(0, (t - 1.5) / 0.3) ** 2 * 220
        g.globalAlpha = Math.max(0, Math.min(1, t / 0.15, (1.8 - t) / 0.3))
        g.fillStyle = 'rgba(6,8,16,.72)'; g.fillRect(x - 150 + slide, y - 30, 300, sub ? 62 : 52)
        g.fillStyle = color; g.fillRect(x - 150 + slide, y - 30, 300, 2); g.fillRect(x - 150 + slide, y + (sub ? 30 : 20), 300, 2)
        g.font = '700 26px B612, sans-serif'; g.fillText(title, x + slide, sub ? y - 7 : y - 4)
        if (sub) { g.font = '13px B612, sans-serif'; g.fillStyle = '#e6ecf5'; g.fillText(sub, x + slide, y + 17) }
      }
      g.globalAlpha = 1
    },
    clear() { parts.length = words.length = 0; trauma = 0; banner = null },
  }
}

/**
 * Fingers (or the mouse) on the playfield, read from input.touches, so the control set needs touches: true.
 * Returns a function to call once per update. Handlers get CSS-pixel points {x, y, id}.
 */
export function gestures(ctx, { down, move, up }) {
  const held = new Map()
  return () => {
    const here = new Set()
    for (const t of ctx.input.touches) {
      const p = { x: t.x, y: t.y, id: t.id }
      if (t.fresh) { held.set(t.id, p); down && down({ x: t.startX, y: t.startY, id: t.id }) }
      if (!held.has(t.id)) continue
      held.set(t.id, p); here.add(t.id); move && move(p)
      if (t.up) here.delete(t.id)
    }
    // a lifted finger is either marked up or already gone from the list
    for (const [id, p] of held) if (!here.has(id)) { held.delete(id); up && up(p) }
  }
}

/** The score bar along the top, clear of the pause button. set([['Score', 10], ...]) */
export function createHud(ctx) {
  const bar = h('div')
  bar.style.cssText = 'position:absolute;top:calc(var(--st) + 10px);left:calc(var(--sl) + 14px);right:calc(var(--sr) + 70px);display:flex;gap:18px;font-size:14px;white-space:nowrap;text-shadow:0 1px 3px #000'
  ctx.ui.append(bar)
  let last = ''
  return {
    set(items) {
      const key = items.join('|')
      if (key === last) return
      last = key
      bar.replaceChildren(...items.map(([label, value]) => h('span', h('span.dimtext', label + ' '), h('b', String(value)))))
    },
    show(on) { bar.hidden = !on },
  }
}

/** A card over the playfield with big buttons. Only one is open at a time. */
export function createMenus(ctx, playSet = 'play') {
  let box = null
  const close = () => { if (box) box.remove(); box = null }
  return {
    get open() { return !!box },
    /** buttons: [{ label, sub, run, primary }] */
    show({ title, text, stats, stars, buttons }) {
      close()
      ctx.setControls('menu')
      const btn = b => h('button' + (b.primary ? '.primary' : ''), { onclick: () => { ctx.audio.play('confirm'); close(); ctx.setControls(playSet); b.run() } },
        h('b', b.label), b.sub ? h('div', { style: 'font-size:12px;opacity:.75;font-weight:400' }, b.sub) : null)
      const card = h('div', h('h2', { style: 'font-size:clamp(22px,6vh,34px)' }, title),
        text ? h('p.dimtext', { style: 'margin-top:6px' }, text) : null,
        stars ? h('p', { style: 'margin-top:6px;font-size:30px;letter-spacing:6px;color:#ffd34d', 'aria-label': `${stars} of 3 stars` }, '★'.repeat(stars), h('span', { style: 'opacity:.22' }, '★'.repeat(3 - stars))) : null,
        stats ? h('p', { style: 'margin-top:8px;color:var(--lamp)' }, stats) : null,
        h('div.row', { style: 'margin-top:14px;justify-content:center' }, buttons.map(btn)))
      card.style.cssText = 'max-width:520px;max-height:100%;overflow:auto;background:rgba(17,22,33,.93);border:1px solid var(--line);border-radius:16px;padding:18px 22px;text-align:center'
      box = h('div.hit', card)
      box.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;padding:calc(var(--st) + 10px) calc(var(--sr) + 14px) calc(var(--sb) + 26px) calc(var(--sl) + 14px)'
      ctx.ui.append(box)
      const first = card.querySelector('button.primary') || card.querySelector('button')
      if (first) first.focus({ preventScroll: true })
    },
    close,
  }
}

export const bestLine = (data, ctx) => `Best on ${ctx.difficulty.id}: ${(data.best[ctx.difficulty.id] || 0).toLocaleString('en')}`
/** Call with the running score; true once, at the moment it passes an earlier best. */
export function bestWatch(data, ctx) {
  let target = data.best[ctx.difficulty.id] || 0
  return score => { if (!target || score <= target) return false; target = 0; return true }
}
/** Records a high score; true when it beat the old one. */
export function record(data, ctx, score) {
  if (score <= (data.best[ctx.difficulty.id] || 0)) return false
  data.best[ctx.difficulty.id] = score
  return true
}
export const topScore = data => Math.max(0, ...Object.values(data.best || {})).toLocaleString('en')
