// The ten mini-games. Two shapes:
//   turn(env, who)  every player has one go; env.score(value, words) ends it. `better` says which end wins.
//   group(env)      everyone at once or passing the phone; env.lose([players], why) ends the round.
// env gives the screen (env.layout), the canvas (returned draw), sound and the difficulty level 0..2.
import { h } from '../../shell/dom.js'
import * as P from './scene.js'
import { EASY, HARD, LETTERS } from './words.js'

const rand = (a, b) => a + Math.random() * (b - a)
const int = (a, b) => Math.floor(rand(a, b + 1))
const any = a => a[Math.floor(Math.random() * a.length)]

const shortFuse = {
  id: 'fuse', name: 'Short Fuse', kind: 'Quick thinking',
  how: 'Name something that fits, then pass the phone. Whoever is holding it when the lantern pops loses. No repeats.',
  group(env) {
    const lv = env.level
    let left = rand(...[[18, 40], [14, 36], [10, 32]][lv]), t = 0, next = 0.6, heat = 0, popped = false, holder = env.first, lock = 0.8, after = 0
    const prompt = () => (lv === 2 && Math.random() < 0.5 ? `Words starting with "${any(LETTERS)}"` : any(lv ? HARD.concat(lv === 1 ? EASY : []) : EASY))
    const title = h('h3', prompt()), who = h('h2')
    const show = () => { who.textContent = env.players[holder]; who.style.color = P.PLAYER_COLORS[holder] }
    const pass = env.tapButton('Said it. Pass!', () => {
      if (popped || lock > 0) return
      holder = (holder + 1) % env.players.length; lock = [1, 1.4, 1.8][lv]; show(); env.sound('whoosh', { volume: 0.5 })
    })
    show()
    title.style.cssText = 'margin:max(44px,7vh) 0 auto;padding:6px 16px;border-radius:99px;background:rgba(38,20,42,.9)'
    env.layout({ left: [who, h('p.soft', 'is holding the lantern')], mid: [title], right: [pass] })
    return {
      moving: true,
      update(dt) {
        t += dt; lock -= dt
        if (popped) { after -= dt; if (after <= 0) env.lose([holder], 'The lantern popped in their hands.'); return }
        left -= dt; next -= dt; heat = Math.min(1, t / 30)
        if (next <= 0) { next = 0.85 - 0.5 * heat; env.audio.synth({ type: 'square', from: 900 + heat * 500, time: 0.04, volume: 0.1 }) }
        pass.classList.toggle('go', lock <= 0)
        if (left <= 0) { popped = true; after = 1.1; env.sound('explode'); env.rumble(1, 400); env.burst(0.5, 0.5, 90); pass.disabled = true }
      },
      draw(g, W, H) { P.lantern(g, W / 2, H * 0.5, H > W ? W * 0.24 : Math.min(H * 0.2, W * 0.11), t, heat, popped) },
    }
  },
}

const deadStop = {
  id: 'clock', name: 'Dead Stop', kind: 'Timing', better: 'low',
  how: 'Stop the clock as close to the target as you can. It goes dark on the way.',
  setup: () => ({ target: int(5, 9) }),
  turn(env, who, shared) {
    const target = shared.target, seen = [3, 1.5, 0][env.level]
    let t = 0, state = 'ready'
    const info = h('p.soft', seen ? `The hand hides after ${seen} seconds.` : 'No hand at all. Count in your head.')
    const btn = env.tapButton('Start', () => {
      if (state === 'ready') { state = 'run'; btn.firstChild.textContent = 'Stop'; env.sound('click') } else if (state === 'run' && t > 0.3) {
        state = 'done'; env.sound('confirm'); btn.disabled = true
        const off = Math.abs(t - target)
        env.score(+off.toFixed(2), `${t.toFixed(2)} s (${off.toFixed(2)} off)`)
      }
    })
    env.layout({ left: [h('h3', `Target: ${target}.00 s`), info], right: [btn] })
    return {
      get moving() { return state === 'run' },
      update(dt) { if (state === 'run') { t += dt; if (t > 20) { state = 'done'; env.score(20, 'Never stopped it') } } },
      draw(g, W, H) {
        const hidden = state === 'run' && t > seen
        P.clock(g, W / 2, H * 0.52, H > W ? W * 0.3 : Math.min(H * 0.29, W * 0.17), state === 'done' || !hidden ? t / 10 : null, hidden ? '? ? ?' : t.toFixed(2), P.PLAYER_COLORS[who])
      },
    }
  },
}

const topItOff = {
  id: 'pour', name: 'Top It Off', kind: 'Steady hand', better: 'low',
  how: 'Hold to pour, let go on the line. One go only, and the line fades once you start.',
  setup: () => ({ line: rand(0.45, 0.86) }),
  turn(env, who, shared) {
    const line = shared.line, lv = env.level
    let fill = 0, speed = 0.12, t = 0, state = 'ready', sip = 0
    const btn = env.holdButton('Hold to pour', () => { if (state === 'ready') state = 'pour' }, () => { if (state === 'pour' && fill > 0.02) finish() })
    function finish() {
      state = 'done'; btn.disabled = true
      const off = Math.abs(fill - line) * 100
      env.sound(off < 4 ? 'coin' : 'click')
      env.score(+off.toFixed(1), fill >= 1 ? 'Overflowed!' : `${off.toFixed(1)}% off the line`)
    }
    env.layout({ left: [h('p.soft', ['The line stays faintly visible.', 'The line disappears as you pour.', 'The line disappears, and the pour speeds up and slows down.'][lv])], right: [btn] })
    return {
      moving: true,
      interrupt() { if (state === 'pour') { state = 'ready'; fill = 0 } },
      update(dt) {
        t += dt
        if (state !== 'pour') return
        speed = 0.16 + fill * 0.14 + (lv === 2 ? Math.sin(t * 5) * 0.09 : 0)
        fill = Math.min(1, fill + speed * dt)
        sip -= dt; if (sip <= 0) { sip = 0.09; env.audio.synth({ type: 'sine', from: 260 + fill * 700, to: 330 + fill * 800, time: 0.08, volume: 0.09 }) }
        if (fill >= 1) finish()
      },
      draw(g, W, H) {
        const gh = H > W ? H * 0.32 : H * 0.5, x = W / 2, y = H * 0.48
        if (state === 'pour') { g.fillStyle = '#ffd27a'; g.fillRect(x - 3, y - gh / 2 - 60, 6, gh * (1 - fill) + 60) }
        P.glass(g, x, y, Math.min(W * (H > W ? 0.4 : 0.16), gh * 0.55), gh, fill, line, state !== 'pour' || lv === 0, t, P.PLAYER_COLORS[who])
      },
    }
  },
}

const quickSpark = {
  id: 'spark', name: 'Quick Spark', kind: 'Reflexes', better: 'low',
  how: 'Tap the moment the light turns green. Jump early and you take the worst time.',
  turn(env) {
    const lv = env.level
    let state = 'ready', wait = 0, shown = 0, t = 0, trickLeft = 0
    const tricks = []
    const btn = env.tapButton('Arm it', () => {
      if (state === 'ready') { state = 'wait'; wait = rand(1.4, 4.5); if (lv === 2) tricks.push(wait * rand(0.3, 0.7)); btn.firstChild.textContent = 'TAP!'; env.sound('click') } else if (state === 'wait' || state === 'trick') end(2000, 'Too early!', 'error')
      else if (state === 'go') { const ms = Math.round(performance.now() - shown); end(ms, `${ms} ms`, 'confirm') }
    })
    function end(v, words, snd) { state = 'done'; btn.disabled = true; env.sound(snd); env.score(v, words) }
    env.layout({ left: [h('p.soft', lv === 2 ? 'A blue flash is a trick. Only green counts.' : 'Red means wait.')], right: [btn] })
    return {
      moving: true,
      interrupt() { if (state === 'ready' || state === 'done') return; state = 'ready'; tricks.length = 0; btn.firstChild.textContent = 'Arm it' },
      update(dt) {
        t += dt
        if (state !== 'wait' && state !== 'trick' && state !== 'go') return
        if (state === 'go') { if (performance.now() - shown > 1500) end(1500, 'Asleep!', 'error'); return }
        wait -= dt
        if (tricks.length && wait <= tricks[0]) { state = 'trick'; tricks.shift(); trickLeft = 0.45 }
        if (state === 'trick') { trickLeft -= dt; if (trickLeft <= 0) state = 'wait' }
        if (wait <= 0) { state = 'go'; shown = performance.now(); env.sound('go', { volume: [1, 0.7, 0.4][lv] }) }
      },
      draw(g, W, H) { P.spark(g, W / 2, H * 0.48, H > W ? W * 0.26 : Math.min(H * 0.22, W * 0.13), state === 'ready' || state === 'done' ? 'off' : state) },
    }
  },
}

const glowCatch = {
  id: 'catch', name: 'Glow Catch', kind: 'Aim', better: 'high',
  how: 'Catch as many fireflies as you can before time runs out. Red ones take points away.',
  turn(env) {
    const lv = env.level, speed = [70, 120, 180][lv], size = [20, 16, 13][lv]
    let t = 0, left = 8, got = 0, state = 'ready', flies = []
    const count = h('h2', '0'), time = h('p.soft', 'Tap the fireflies, anywhere on screen.')
    const btn = env.tapButton('Start', () => {
      if (state !== 'ready') return
      state = 'run'; btn.style.visibility = 'hidden'; env.sound('go', { volume: 0.5 })
      for (let i = 0; i < 6; i++) flies.push(make(i >= 6 - [1, 2, 3][lv]))
    })
    const box = () => (env.H > env.W ? { x0: env.W * 0.08, x1: env.W * 0.92, y0: env.H * 0.3, y1: env.H * 0.72 } : { x0: env.W * 0.24, x1: env.W * 0.72, y0: env.H * 0.2, y1: env.H * 0.84 })
    const make = bad => { const b = box(), a = rand(0, 7); return { bad, x: rand(b.x0, b.x1), y: rand(b.y0, b.y1), vx: Math.cos(a) * speed, vy: Math.sin(a) * speed } }
    env.layout({ left: [count, time], right: [btn] })
    return {
      moving: true,
      update(dt) {
        t += dt
        if (state !== 'run') return
        left -= dt; time.textContent = `${Math.max(0, left).toFixed(1)} s left`
        const b = box()
        for (const f of flies) {
          f.x += f.vx * dt + Math.sin(t * 6 + f.y * 0.05) * 30 * dt; f.y += f.vy * dt + Math.cos(t * 5 + f.x * 0.05) * 30 * dt
          if (f.x < b.x0 || f.x > b.x1) { f.vx = -f.vx; f.x = Math.max(b.x0, Math.min(b.x1, f.x)) }
          if (f.y < b.y0 || f.y > b.y1) { f.vy = -f.vy; f.y = Math.max(b.y0, Math.min(b.y1, f.y)) }
        }
        if (left <= 0) { state = 'done'; env.sound('confirm'); env.score(got, `${got} caught`) }
      },
      tap(x, y) {
        if (state !== 'run') return
        const i = flies.findIndex(f => Math.hypot(f.x - x, f.y - y) < size * 1.9)
        if (i < 0) return
        const f = flies[i]
        got += f.bad ? -2 : 1; count.textContent = got
        env.sound(f.bad ? 'error' : 'coin', { volume: 0.6 }); env.burst(f.x / env.W, f.y / env.H, f.bad ? 6 : 12)
        flies[i] = make(f.bad)
      },
      draw(g) { for (const f of flies) P.firefly(g, f.x, f.y, size, t, f.bad) },
    }
  },
}

const PADS = [['#ff6f61', '●', 262], ['#3fc1b0', '▲', 330], ['#ffc65c', '■', 392], ['#8f7bff', '◆', 523], ['#6fd35a', '★', 659], ['#59b7ff', '✚', 784]]
const echoPads = {
  id: 'echo', name: 'Echo Pads', kind: 'Memory',
  how: 'Watch the pads, repeat the pattern, then pass it on. It grows every turn. First slip loses.',
  group(env) {
    const lv = env.level, n = lv ? 6 : 4, gap = [0.6, 0.48, 0.34][lv]
    const seq = [int(0, n - 1), int(0, n - 1)]
    let holder = env.first, state = 'wait', t = 0, i = 0, flash = -1, flashLeft = 0, after = 0
    const who = h('h2'), say = h('p.soft')
    const pads = PADS.slice(0, n).map(([c, mark], k) => env.plainTap(h('button', { style: `background:${c};color:#2a0f24;border-color:${c}`, 'aria-label': `Pad ${k + 1}` }, mark), () => press(k)))
    const ready = env.tapButton('Show me', () => { if (state === 'wait') { state = 'show'; t = 0.35; i = 0; ready.disabled = true; say.textContent = 'Watch…' } })
    const light = (k, long) => { flash = k; flashLeft = long; pads.forEach((p, j) => p.classList.toggle('lit', j === k)); env.audio.synth({ type: 'triangle', from: PADS[k][2], time: long + 0.12, volume: 0.25 }) }
    const turn = () => { who.textContent = env.players[holder]; who.style.color = P.PLAYER_COLORS[holder]; say.textContent = `Pattern of ${seq.length}. Ready?`; state = 'wait'; ready.disabled = false }
    function press(k) {
      if (state !== 'input') return
      light(k, 0.18)
      if (k !== seq[i]) { state = 'lost'; after = 1.6; env.sound('lose'); env.rumble(0.8, 250); say.textContent = `Missed! The next pad was ${PADS[seq[i]][1]}.`; return }
      if (++i === seq.length) { state = 'good'; after = 0.8; say.textContent = 'Nailed it. Pass the phone.'; env.sound('coin') }
    }
    turn()
    env.layout({ left: [who, say], mid: [h('div.pads', { style: n === 4 ? 'grid-template-columns:repeat(2,minmax(0,1fr));max-width:300px' : '' }, pads)], right: [ready] })
    return {
      update(dt) {
        if (flash >= 0) { flashLeft -= dt; if (flashLeft <= 0) { pads[flash].classList.remove('lit'); flash = -1 } }
        if (state === 'show') {
          t -= dt
          if (t > 0) return
          if (i === seq.length) { state = 'input'; i = 0; say.textContent = 'Your turn.'; return }
          light(seq[i++], gap * 0.65); t = gap
        } else if (state === 'good' || state === 'lost') {
          after -= dt
          if (after > 0) return
          if (state === 'lost') { state = 'over'; return env.lose([holder], `Broke the chain at ${seq.length}.`) }
          holder = (holder + 1) % env.players.length; seq.push(int(0, n - 1)); turn()
        }
      },
    }
  },
}

const straightFace = {
  id: 'bluff', name: 'Straight Face', kind: 'Bluffing',
  how: 'One player sees a secret card and says a number, true or not. The other decides: believe it or call it.',
  group(env) {
    const max = [6, 9, 12][env.level], n = env.players.length
    const teller = env.first, judge = (teller + int(1, n - 1)) % n, card = int(1, max)
    let claim = 0, after = 0, verdict = null
    const name = i => h('b', { style: `color:${P.PLAYER_COLORS[i]}` }, env.players[i])
    const step = (...kids) => env.card(env.header(), ...kids)
    step(h('h3', 'Only ', name(teller), ' may look'), h('p.soft', env.players[judge], ' will judge the claim.'), h('div.row', env.plainTap(h('button.go', 'Show my card'), look)))
    function look() {
      env.sound('click')
      step(h('p.soft', 'Your card (1 to ' + max + ')'), h('div.secret', String(card)), h('p', 'Say any number out loud, then tap it. Truth or lie, keep a straight face.'),
        h('div.picks', Array.from({ length: max }, (_, i) => env.plainTap(h('button', String(i + 1)), () => say(i + 1)))))
    }
    function say(v) {
      claim = v; env.sound('confirm')
      step(h('p', 'Hand the phone to ', name(judge), '.'), h('h2', `“It’s a ${claim}.”`), h('p.soft', 'Do you believe it?'),
        h('div.row', env.plainTap(h('button.go', 'I believe it'), () => decide(true)), env.plainTap(h('button.go', 'That’s a lie'), () => decide(false))))
    }
    function decide(believe) {
      if (verdict) return
      const honest = claim === card, right = believe === honest
      verdict = { loser: right ? teller : judge, why: `The card was ${card} and the claim was ${claim}. ${right ? env.players[judge] + ' read it right.' : env.players[judge] + ' got it wrong.'}` }
      step(h('p.soft', 'The card was'), h('div.secret', String(card)), h('h3', honest ? 'It was the truth.' : 'It was a lie!'))
      env.sound(honest ? 'coin' : 'hit'); after = 1.8
    }
    return { update(dt) { if (after > 0 && (after -= dt) <= 0) env.lose([verdict.loser], verdict.why) } }
  },
}

const shortStraw = {
  id: 'straw', name: 'Short Straw', kind: 'Pure luck',
  how: 'Take turns drawing from the bundle. One straw is short.',
  group(env) {
    const n = env.players.length, count = Math.max([9, 7, 6][env.level], Math.min(12, n + [3, 1, 0][env.level]))
    const bad = int(0, count - 1)
    let holder = env.first, left = count, after = 0, over = false
    const who = h('h2'), say = h('p.soft')
    const turn = () => { who.textContent = env.players[holder]; who.style.color = P.PLAYER_COLORS[holder]; say.textContent = `${left} straws left. Draw one.` }
    const straws = Array.from({ length: count }, (_, i) => env.plainTap(h('button', { 'aria-label': `Straw ${i + 1}` }), () => {
      const s = straws[i]
      if (over || s.classList.contains('gone')) return
      if (i === bad) { over = true; after = 1.6; s.classList.add('short'); say.textContent = 'Short straw!'; env.sound('lose'); env.rumble(1, 300); env.burst(0.5, 0.55, 50); return }
      s.classList.add('gone'); s.disabled = true; left--; holder = (holder + 1) % n; env.sound('whoosh', { volume: 0.6 }); turn()
    }))
    turn()
    env.layout({ left: [who, say], mid: [h('div.straws', straws)], right: [], wide: true })
    return { update(dt) { if (after > 0 && (after -= dt) <= 0) env.lose([holder], 'Drew the short straw.') } }
  },
}

const shuffled = a => { for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]] } return a }
/** A board of tiles for the two finding games, laid out to suit how many there are. */
const board = (cells, cols) => h('div.grid', { style: `grid-template-columns:repeat(${cols},minmax(0,1fr))` }, cells)

const countMeIn = {
  id: 'count', name: 'Count Me In', kind: 'Sharp eyes', better: 'low',
  how: 'Tap the numbers in order, from 1 upward, as fast as you can. A wrong tap costs a second.',
  turn(env) {
    const n = [9, 12, 16][env.level], order = shuffled(Array.from({ length: n }, (_, i) => i + 1))
    let next = 1, t = 0, state = 'ready'
    const time = h('h2', '0.0 s'), say = h('p.soft', `Find 1 to ${n}. The numbers show when you start.`)
    const cells = order.map(v => env.plainTap(h('button', { disabled: true }, '?'), () => press(v)))
    const btn = env.tapButton('Start', () => {
      if (state !== 'ready') return
      state = 'run'; btn.style.visibility = 'hidden'; env.sound('go', { volume: 0.5 })
      cells.forEach((c, i) => { c.disabled = false; c.textContent = String(order[i]) })
    })
    function press(v) {
      if (state !== 'run') return
      if (v !== next) { t += 1; say.textContent = 'Wrong one: a second added.'; env.sound('error', { volume: 0.5 }); env.rumble(0.4, 60); return }
      const c = cells[order.indexOf(v)]
      c.classList.add('done'); c.disabled = true; next++
      env.audio.synth({ type: 'triangle', from: 330 * 2 ** (v / 12), time: 0.09, volume: 0.2 })
      if (next > n) { state = 'done'; env.sound('confirm'); env.score(+t.toFixed(2), `${t.toFixed(2)} s`) }
    }
    env.layout({ left: [time, say], mid: [board(cells, n === 9 ? 3 : 4)], right: [btn] })
    return {
      update(dt) {
        if (state !== 'run') return
        t += dt; time.textContent = t.toFixed(1) + ' s'
        if (t >= 60) { state = 'done'; env.score(60, 'Ran out of time') }
      },
    }
  },
}

const LOOKALIKES = [['O', 'Q'], ['E', 'F'], ['b', 'd'], ['p', 'q'], ['M', 'W'], ['6', '9'], ['C', 'G'], ['U', 'V'], ['S', '5'], ['Z', '2'], ['8', '3'], ['n', 'u']]
const oddOneOut = {
  id: 'odd', name: 'Odd One Out', kind: 'Sharp eyes', better: 'low',
  how: 'One tile is not like the others. Find it three times over. A wrong tap costs a second.',
  turn(env) {
    const n = [12, 20, 30][env.level], cols = [4, 5, 6][env.level], pairs = shuffled(LOOKALIKES.slice()).slice(0, 3)
    let round = 0, odd = -1, t = 0, state = 'ready'
    const time = h('h2', '0.0 s'), say = h('p.soft', 'Three boards. Tap the odd tile in each.')
    const cells = Array.from({ length: n }, (_, i) => env.plainTap(h('button', { disabled: true }, '?'), () => press(i)))
    const deal = () => {
      const [a, b] = Math.random() < 0.5 ? pairs[round] : pairs[round].slice().reverse()
      odd = int(0, n - 1)
      cells.forEach((c, i) => { c.disabled = false; c.textContent = i === odd ? b : a })
      say.textContent = `Board ${round + 1} of 3`
    }
    const btn = env.tapButton('Start', () => { if (state !== 'ready') return; state = 'run'; btn.style.visibility = 'hidden'; env.sound('go', { volume: 0.5 }); deal() })
    function press(i) {
      if (state !== 'run') return
      if (i !== odd) { t += 1; say.textContent = 'Not that one: a second added.'; env.sound('error', { volume: 0.5 }); env.rumble(0.4, 60); return }
      env.sound('coin', { volume: 0.6 })
      if (++round < 3) return deal()
      state = 'done'; cells.forEach(c => { c.disabled = true }); env.sound('confirm'); env.score(+t.toFixed(2), `${t.toFixed(2)} s`)
    }
    env.layout({ left: [time, say], mid: [board(cells, cols)], right: [btn] })
    return {
      update(dt) {
        if (state !== 'run') return
        t += dt; time.textContent = t.toFixed(1) + ' s'
        if (t >= 60) { state = 'done'; env.score(60, 'Ran out of time') }
      },
    }
  },
}

export const MINIS = [shortFuse, deadStop, topItOff, quickSpark, glowCatch, echoPads, straightFace, shortStraw, countMeIn, oddOneOut]
