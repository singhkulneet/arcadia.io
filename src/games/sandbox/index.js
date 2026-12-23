// Reference game for the shared interfaces. Dev builds only. Collect dots, dash with the action button.
const SONG = { bpm: 112, bars: 2, tracks: [{ wave: 'triangle', volume: 0.12, decay: 0.3, notes: 'A2 - A2 - C3 - E3 - A2 - G2 - C3 - D3 - F2 - F2 - A2 - C3 - G2 - G2 - B2 - D3 -' }], drums: { kick: 'x...x...x...x...', hat: '..x...x...x...x.' } }

export default {
  id: 'sandbox',
  ready: true,
  saveVersion: 1,
  newSave: () => ({ dots: 0 }),
  describe: d => `${d.dots} dots collected`,
  controls: {
    sets: { play: {
      actions: { dash: { keys: ['Space'], pad: ['A'] } },
      axes: { x: { neg: ['ArrowLeft', 'KeyA'], pos: ['ArrowRight', 'KeyD'], pad: 'LX' }, y: { neg: ['ArrowUp', 'KeyW'], pos: ['ArrowDown', 'KeyS'], pad: 'LY' }, lookX: { pad: 'RX' }, lookY: { pad: 'RY' } },
      mouse: { x: 'lookX', y: 'lookY' },
      touch: { left: { type: 'stick', x: 'x', y: 'y' }, look: { x: 'lookX', y: 'lookY' }, right: [{ action: 'dash', label: 'Dash', size: 'l' }] },
    } },
    start: 'play',
  },
  async create(ctx) {
    const g = ctx.canvas.getContext('2d', { alpha: false })
    const hud = document.createElement('div')
    hud.style.cssText = 'position:absolute;top:calc(var(--st) + 14px);left:calc(var(--sl) + 18px);font-size:20px'
    ctx.ui.append(hud)
    const p = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0 }
    let dot = { x: 120, y: 0 }, view = ctx.view, quality = ctx.quality
    const show = () => { hud.textContent = `${ctx.save.data.dots} dots` }
    show(); ctx.audio.song(SONG)
    return {
      update(dt) {
        p.px = p.x; p.py = p.y
        g.looked = (g.looked || 0) + ctx.input.drag('lookX')
        const speed = 260 - 40 * ctx.difficulty.level
        p.vx += (ctx.input.axis('x') * speed - p.vx) * 0.18; p.vy += (ctx.input.axis('y') * speed - p.vy) * 0.18
        if (ctx.input.pressed('dash')) { p.vx *= 4; p.vy *= 4; ctx.audio.play('whoosh'); ctx.input.rumble(0.5, 60) }
        p.x = Math.max(-view.w / 2, Math.min(view.w / 2, p.x + p.vx * dt)); p.y = Math.max(-view.h / 2, Math.min(view.h / 2, p.y + p.vy * dt))
        if (Math.hypot(p.x - dot.x, p.y - dot.y) < 32) {
          ctx.save.data.dots++; ctx.save.commit(); ctx.audio.play('coin'); show()
          dot = { x: (Math.random() - 0.5) * view.w * 0.7, y: (Math.random() - 0.5) * view.h * 0.6 }
        }
      },
      render(a) {
        const d = view.dpr
        g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = quality.level > 1 ? '#123' : '#111'; g.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
        g.setTransform(d, 0, 0, d, ctx.canvas.width / 2, ctx.canvas.height / 2)
        const ball = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
        ball(dot.x, dot.y, 12, '#ffb648'); ball(p.px + (p.x - p.px) * a, p.py + (p.y - p.py) * a, 20, '#6fd3ff')
      },
      resize(v) { view = v; ctx.canvas.width = v.w * v.dpr; ctx.canvas.height = v.h * v.dpr },
      setQuality(q) { quality = q },
      pauseItems: () => [{ label: 'Start over', run() { p.x = p.y = 0 } }],
      destroy() {},
    }
  },
}
