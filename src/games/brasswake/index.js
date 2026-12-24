// Brasswake. The contract is in INTERFACES.md.
export default {
  id: "brasswake",
  saveVersion: 1,
  newSave: () => ({ best: 0 }),
  describe: d => `Best ${d.best}`,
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
