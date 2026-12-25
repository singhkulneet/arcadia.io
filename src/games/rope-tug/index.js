// Tug of war: tap on the beat to heave. Mashing just makes your team slip.
import { createDuel, duelControls, duelSave, describeDuel, glowSprite, COLORS, clamp, lerp, rand } from '../_duel/kit.js'

const W = 1600, H = 900, ROPE = 430, LIMIT = 250
const WINDOW = 0.13 // seconds either side of the beat that still count

// hit: chance of landing each beat. power: how hard it pulls when it does.
const CPU = [{ hit: 0.5, power: 0.75 }, { hit: 0.74, power: 0.95 }, { hit: 0.92, power: 1.08 }]

const SONG = { bpm: 100, bars: 1, tracks: [{ wave: 'triangle', volume: 0.07, decay: 0.35, notes: 'C3 - - - G2 - - - C3 - - - D#3 - G2 -' }], drums: { hat: '..x...x...x...x.' } }

function build(kit) {
  const { ctx } = kit
  const glow = [glowSprite(COLORS[0].main), glowSprite(COLORS[1].main)]
  let pos = 0, vel = 0, beat = 0, gap = 0.95, count = 0, team = []

  const fresh = () => ({ claimed: -1, combo: 0, slip: 0, flash: 0, word: '', wordFor: 0, lean: 0, cpuAt: null })
  function reset() { pos = 0; vel = 0; beat = 1.0; gap = 0.95; count = 0; team = [fresh(), fresh()] }

  function say(t, word) { t.word = word; t.wordFor = 0.6 }

  function tap(p) {
    const t = team[p]
    if (kit.phase !== 'play' || t.slip > 0) return
    // Which beat is this tap nearest to: the next one, or the one just gone?
    const before = gap - beat
    const early = beat < before
    const off = early ? beat : before
    const which = early ? count + 1 : count
    if (off <= WINDOW && which > 0 && t.claimed !== which) {
      t.claimed = which
      t.combo++
      const perfect = off < WINDOW * 0.45
      heave(p, (perfect ? 1.25 : 1) * (1 + Math.min(t.combo, 8) * 0.08))
      say(t, perfect ? (t.combo > 2 ? `Perfect x${t.combo}` : 'Perfect') : 'Heave')
    } else {
      t.combo = 0; t.slip = 0.55
      vel += (p ? -1 : 1) * 26
      say(t, early ? 'Too soon' : 'Too late')
      ctx.audio.play('error', { volume: 0.5, pan: p ? 0.6 : -0.6 })
    }
  }

  function heave(p, strength) {
    const t = team[p]
    vel += (p ? 1 : -1) * 78 * strength
    t.flash = 1; t.lean = 1
    const x = p ? W - 420 : 420
    kit.burst(x + pos, ROPE + 190, '#c9a06a', 14, 260, 10, 0.5)
    kit.shake(5 + strength * 4)
    ctx.audio.synth({ type: 'sine', from: p ? 130 : 160, to: 60, time: 0.18, volume: 0.6, pan: p ? 0.5 : -0.5 })
    ctx.audio.synth({ noise: 1, time: 0.12, volume: 0.22, filter: [900, 250], pan: p ? 0.5 : -0.5 })
    ctx.input.rumble(0.5, 40)
  }

  function update(dt) {
    beat -= dt
    if (beat <= 0) {
      count++
      // The drum quickens the longer the pull lasts.
      gap = Math.max(0.52, 0.95 - count * 0.012)
      beat += gap
      ctx.audio.synth({ type: 'sine', from: 190, to: 70, time: 0.16, volume: 0.55 })
      ctx.audio.synth({ noise: 1, time: 0.05, volume: 0.2, filter: 2500 })
      if (kit.solo) { const c = kit.cpu(CPU); team[1].cpuAt = Math.random() < c.hit ? gap + rand(-0.05, 0.08) : null }
    }
    for (const p of [0, 1]) {
      const t = team[p]
      t.slip = Math.max(0, t.slip - dt)
      if (kit.isCpu(p)) {
        if (t.cpuAt !== null && (t.cpuAt -= dt) <= 0) { heave(1, kit.cpu(CPU).power * 1.15); say(t, 'Heave'); t.cpuAt = null }
      } else if (kit.pressed(p)) tap(p)
    }
    // Long pulls end faster: the mud gets slicker and every heave carries further.
    pos += vel * dt * (1 + count * 0.02); vel *= Math.pow(0.12, dt)
    if (pos <= -LIMIT) win(0)
    else if (pos >= LIMIT) win(1)
  }

  function win(p) {
    kit.score(p, 'Over the line!')
    kit.burst(W / 2, ROPE + 180, '#c9a06a', 90, 800, 18, 1); kit.burst(W / 2, ROPE, COLORS[p].main, 60, 900, 12, 1)
    kit.shake(26); ctx.audio.play('bighit')
  }

  function background(g) {
    const sky = g.createLinearGradient(0, 0, 0, H)
    sky.addColorStop(0, '#201a45'); sky.addColorStop(0.45, '#8a3f66'); sky.addColorStop(0.68, '#f08a55'); sky.addColorStop(0.69, '#4c3326'); sky.addColorStop(1, '#1e140f')
    g.fillStyle = sky; g.beginPath(); g.roundRect(0, 0, W, H, 40); g.fill()
    g.save(); g.clip()
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${rand(0.2, 0.8)})`; g.fillRect(rand(0, W), rand(0, 240), 3, 3) }
    g.fillStyle = 'rgba(255,214,150,.9)'; g.beginPath(); g.arc(W / 2, 560, 130, 0, 7); g.fill()
    for (const [y, c] of [[560, '#5b2f55'], [600, '#3c2342']]) {
      g.fillStyle = c; g.beginPath(); g.moveTo(0, H)
      for (let x = 0; x <= W; x += 100) g.lineTo(x, y + rand(-35, 35))
      g.lineTo(W, H); g.fill()
    }
    g.fillStyle = '#4c3326'; g.fillRect(0, 620, W, H - 620)
    g.fillStyle = '#2a1a12'; g.beginPath(); g.ellipse(W / 2, 700, 190, 52, 0, 0, 7); g.fill()
    g.fillStyle = '#3d281b'; g.beginPath(); g.ellipse(W / 2 - 30, 694, 100, 24, 0, 0, 7); g.fill()
    for (let i = 0; i < 700; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,200,150,.12)' : 'rgba(0,0,0,.25)'; g.fillRect(rand(0, W), rand(630, H), rand(3, 9), 4) }
    g.restore()
  }

  function puller(g, x, p, i, lean, slip) {
    const c = COLORS[p], d = p ? 1 : -1 // d: the way this team pulls
    const tilt = d * (0.38 + lean * 0.22 - slip * 0.6)
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, 698, 58, 14, 0, 0, 7); g.fill()
    g.save(); g.translate(x - d * 28, 690)
    g.strokeStyle = '#191422'; g.lineWidth = 24; g.lineCap = 'round'
    g.beginPath(); g.moveTo(-d * 26, 0); g.lineTo(d * 8, -86); g.moveTo(d * 24, -2); g.lineTo(d * 8, -86); g.stroke()
    g.translate(d * 8, -86); g.rotate(tilt)
    g.strokeStyle = c.deep; g.lineWidth = 62; g.beginPath(); g.moveTo(0, -6); g.lineTo(0, -96); g.stroke()
    g.strokeStyle = c.main; g.lineWidth = 44; g.beginPath(); g.moveTo(-d * 4, -14); g.lineTo(-d * 4, -96); g.stroke()
    g.fillStyle = '#f1c08f'; g.beginPath(); g.arc(0, -156, 34, 0, 7); g.fill()
    g.fillStyle = c.deep; g.beginPath(); g.arc(0, -164, 36, Math.PI, 0); g.fill()
    g.fillStyle = '#191422'; g.beginPath(); g.arc(-d * 15, -154, 4.5, 0, 7); g.fill()
    g.restore()
    // Arms reach down to the rope.
    const sx = x - d * 20 + Math.sin(tilt) * 90, sy = 604 - Math.cos(tilt) * 84
    g.strokeStyle = '#f1c08f'; g.lineWidth = 18; g.lineCap = 'round'
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(x - d * 18 * (i + 1) * 0.2, ROPE + 64); g.stroke()
  }

  function draw(g, a) {
    const x = pos
    // Winning lines.
    for (const p of [0, 1]) {
      const lx = W / 2 + (p ? LIMIT : -LIMIT)
      g.strokeStyle = COLORS[p].main; g.lineWidth = 10; g.setLineDash([22, 14]); g.beginPath(); g.moveTo(lx, 640); g.lineTo(lx, 780); g.stroke(); g.setLineDash([])
    }
    const ry = ROPE + 64
    for (const p of [1, 0]) for (let i = 2; i >= 0; i--) puller(g, W / 2 + (p ? 1 : -1) * (290 + i * 150) + x, p, i, team[p].lean, team[p].slip > 0 ? 1 : 0)
    g.strokeStyle = '#8a6338'; g.lineWidth = 22; g.beginPath(); g.moveTo(120 + x, ry + 6); g.quadraticCurveTo(W / 2 + x, ry + 12, W - 120 + x, ry + 6); g.stroke()
    g.strokeStyle = '#d9ad6c'; g.lineWidth = 12; g.setLineDash([20, 10]); g.beginPath(); g.moveTo(120 + x, ry + 3); g.quadraticCurveTo(W / 2 + x, ry + 9, W - 120 + x, ry + 3); g.stroke(); g.setLineDash([])
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(W / 2 + x - 30, ry + 12); g.lineTo(W / 2 + x + 30, ry + 12); g.lineTo(W / 2 + x, ry + 100 + Math.sin(kit.time * 4) * 5); g.fill()

    // One beat drum per side: the ring closes on the circle exactly on the beat.
    for (const p of [0, 1]) {
      const t = team[p], c = COLORS[p]
      const dx = p ? W - 250 : 250, dy = 220
      if (kit.quality.level >= 1 && t.flash > 0.05) { g.globalAlpha = t.flash * 0.8; g.drawImage(glow[p], dx - 220, dy - 220, 440, 440); g.globalAlpha = 1 }
      g.fillStyle = t.slip > 0 ? '#3a3d48' : c.deep; g.beginPath(); g.arc(dx, dy, 100 + t.flash * 10, 0, 7); g.fill()
      g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.arc(dx, dy, 100, 0, 7); g.stroke()
      if (kit.phase === 'play') {
        const k = beat / gap
        g.strokeStyle = beat < WINDOW || gap - beat < WINDOW ? '#ffd166' : c.main; g.lineWidth = 12
        g.beginPath(); g.arc(dx, dy, 100 + k * 130, 0, 7); g.stroke()
      }
      kit.text(kit.isCpu(p) ? 'CPU' : 'TAP', dx, dy, p, 52)
      if (kit.phase !== 'menu') kit.text(String(kit.scores[p]), W / 2 + (p ? 110 : -110), 150, p, 120, c.main)
      if (t.wordFor > 0) kit.text(t.word, dx + (p ? -250 : 250), dy, p, 52, t.slip > 0 ? '#ff9a8a' : '#ffd166')
    }
  }

  return {
    background, draw, update, reset,
    down(p) { tap(p) },
    tick(dt) { for (const t of team) { t.flash = Math.max(0, t.flash - dt * 3); t.lean = Math.max(0, t.lean - dt * 2.5); t.wordFor -= dt } },
  }
}

export default {
  id: 'rope-tug', saveVersion: 1, newSave: duelSave, describe: describeDuel, controls: duelControls(),
  async create(ctx) {
    ctx.audio.song(SONG)
    return createDuel(ctx, {
      title: 'Rope Tug',
      how: {
        touch: 'Tap your side just as the ring closes on your drum. Keep the rhythm for a stronger heave; mash and you slip.',
        keys: 'Tap Space (Blue) or Enter (Red) just as the ring closes on your drum. Keep the rhythm; mash and you slip.',
      },
      table: { w: W, h: H }, toWin: 3, rivals: ['Twig', 'Knots', 'Anchor', 'Oxen', 'The Mountain'], build,
    })
  },
}
