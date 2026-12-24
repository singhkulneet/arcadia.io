// The quality gate: plays every game the way a person would on a phone and on a computer, with real touch and key events,
// and fails on anything a first-time player would hit. `npm run gate` runs all games, `npm run gate -- neon-apex skytether` some.
// `npm run ship` runs it for the games an outgoing change touches, and stops the release if it fails.
//
// A game needs nothing special to pass. It may put `gate: { phase() }` on its instance, returning 'menu', 'play' or 'over',
// so the gate knows for certain that it reached play. Physics, reach and balance tests are each game's own test/<id>.test.mjs.
import test, { describe, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium, devices } from 'playwright'

const FILE = 'file://' + resolve('dist/dev.html')
const wanted = (process.env.GATE || '').split(/[ ,]+/).filter(Boolean)
const ids = readdirSync('src/games').filter(d => existsSync(`src/games/${d}/info.js`) && d !== 'sandbox' && (!wanted.length || wanted.includes(d)))
const orientation = id => (/orientation:\s*'(\w+)'/.exec(readFileSync(`src/games/${id}/info.js`, 'utf8')) || [])[1] || 'landscape'

const PROFILES = [
  { name: 'iPhone sideways', touch: true, context: { ...devices['iPhone 13'], viewport: { width: 844, height: 390 } } },
  { name: 'iPhone upright', touch: true, upright: true, context: { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } } },
  { name: 'Android sideways', touch: true, context: { ...devices['Pixel 7'], viewport: { width: 915, height: 412 } } },
  { name: 'computer', touch: false, context: { viewport: { width: 1280, height: 720 } } },
]
const THUMB = 36 // CSS pixels: the smallest side a button may have on a touchscreen, unless it is long (28 at the very least)
const STEP_MS = 4 // the most one update may cost on this machine; a phone is three to four times slower and has 16 ms
const sleep = ms => new Promise(r => setTimeout(r, ms))

let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser.close() })

// What is on screen right now, read inside the page.
const look = () => {
  const s = window.__shell.session, input = window.__shell.input, vw = innerWidth, vh = innerHeight
  const shown = el => { const r = el.getBoundingClientRect(), c = getComputedStyle(el); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0.05 && !el.disabled }
  const box = el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, text: (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40), focus: el === document.activeElement, primary: el.matches('.primary, [data-first]') } }
  const onTop = el => { const r = el.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!t && (el.contains(t) || t.contains(el)) }
  // Menus are looked for in the whole game stage, since some games hang them beside the shell's own layer.
  const scrolls = el => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 1) return true } return false }
  const stage = document.getElementById('stage')
  const layer = document.querySelector('#app > .layer:last-child:not(.base)') // a game's own full-screen layer, or the pause screen
  const buttons = s && stage ? [...stage.querySelectorAll('button, .hit'), ...(layer ? layer.querySelectorAll('button, .hit') : [])].filter(el => shown(el) && !el.matches('.pausebtn, .tbtn') && !el.closest('.touch')).map(el => ({ ...box(el), top: onTop(el), scrolls: scrolls(el) })) : []
  const pads = s && s.touchRoot ? [...s.touchRoot.querySelectorAll('.tbtn')].filter(shown).map(box) : []
  const zones = s && s.touchRoot ? [...s.touchRoot.querySelectorAll('.tzone')].filter(shown).map(box) : []
  const set = input.set || {}
  const keys = [...Object.values(set.actions || {}).flatMap(a => a.keys || []), ...Object.values(set.axes || {}).flatMap(a => [...(a.neg || []), ...(a.pos || [])])].filter(k => !/^Mouse/.test(k))
  const inst = s && s.instance
  return { running: !!(s && s.running), ui: input.uiMode, touches: !!set.touches, buttons, pads, zones, keys, vw, vh, phase: inst && inst.gate && inst.gate.phase ? inst.gate.phase() : null }
}

const AVOID = /^(back|quit|exit|menu|main menu|leave|settings|options|how to play|help|controls|credits|close|cancel|no)\b/i
const PREFER = /\b(play|start|begin|quick|fight|race|go|continue|next|ok|yes|ready|skip|solo|one player|single|computer|cpu|story|career|season|arcade|new)\b/i
const START = /^(start|play|begin|kick off|fight|race|go|let's go|deal|roll)\b/i
function choose(buttons) {
  const ok = buttons.filter(b => b.top && !AVOID.test(b.text))
  return ok.find(b => START.test(b.text)) || ok.find(b => b.focus) || ok.find(b => b.primary) || ok.find(b => PREFER.test(b.text)) || ok[0] || null
}

function layoutFaults(seen, profile) {
  const out = []
  for (const b of [...seen.buttons, ...seen.pads]) {
    const name = `"${b.text || 'button'}"`
    if (b.scrolls) continue // further down a list that scrolls
    if (b.x < -1 || b.y < -1 || b.x + b.w > seen.vw + 1 || b.y + b.h > seen.vh + 1) out.push(`${name} runs off the screen (${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}x${Math.round(b.h)} on ${seen.vw}x${seen.vh})`)
    else if (profile.touch && (Math.min(b.w, b.h) < 28 || (Math.min(b.w, b.h) < THUMB && Math.max(b.w, b.h) < 60))) // a long thin target is still easy to hit
      out.push(`${name} is too small for a thumb (${Math.round(b.w)}x${Math.round(b.h)})`)
  }
  return out
}

async function run(id, profile, t) {
  const ctx = await browser.newContext(profile.context)
  const page = await ctx.newPage(), errors = [], faults = new Set()
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const cdp = await ctx.newCDPSession(page)
  const finger = (type, pts = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1 })) })
  const poke = async b => {
    const x = b.x + b.w / 2, y = b.y + b.h / 2
    if (profile.touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y)
  }
  try {
    await page.goto(`${FILE}#play=${id}`)
    await page.waitForFunction(() => window.__shell && __shell.session && __shell.session.running, null, { timeout: 30000 })
    await sleep(400)
    const shot0 = await page.screenshot()

    // 1. Menus: take the default choice on each screen until the game is being played.
    let seen = await page.evaluate(look), taps = 0, reached = false, pressed = 0, quiet = false
    for (; taps < 14; taps++) {
      for (const f of layoutFaults(seen, profile)) faults.add(f)
      if (seen.phase ? seen.phase === 'play' : !seen.ui) { reached = true; break }
      const b = choose(seen.buttons)
      if (!b) {
        await sleep(700); seen = await page.evaluate(look)
        if (choose(seen.buttons)) continue
        if (pressed) reached = quiet = true // past the menus, on a screen that is tapped or watched, not a list of buttons
        break
      }
      await poke(b); pressed++; await sleep(450)
      seen = await page.evaluate(look)
    }
    // A game played entirely with on-screen buttons (cards, boards) never leaves its menus, and that is fine if it has buttons.
    const boardGame = !reached && seen.ui && (seen.buttons.length > 0 || pressed > 0) && !seen.phase
    assert.ok(reached || boardGame, `never got from the menus into play after ${taps} taps; last screen had: ${seen.buttons.map(b => b.text).join(' | ') || 'no buttons'}`)

    // 2. In play on a touchscreen there has to be something to touch.
    if (profile.touch && reached && !quiet) assert.ok(seen.pads.length + seen.zones.length > 0 || seen.touches || seen.buttons.length > 0, 'in play there are no touch controls: no buttons, no stick, and the game does not read fingers')
    if (!profile.touch && reached && !quiet) assert.ok(seen.keys.length > 0 || seen.buttons.length > 0 || seen.touches, 'in play there are no keys to press')

    // 3. Mash the controls for a few seconds, as a new player would. The picture must change and nothing may break.
    const shotA = await page.screenshot()
    const until = Date.now() + 4500
    let rnd = 12345; const rand = () => (rnd = (rnd * 1664525 + 1013904223) >>> 0) / 2 ** 32
    while (Date.now() < until) {
      seen = await page.evaluate(look)
      for (const f of layoutFaults(seen, profile)) faults.add(f)
      if (seen.ui) { const b = choose(seen.buttons); if (b) await poke(b); else await poke({ x: seen.vw * (0.15 + rand() * 0.7), y: seen.vh * (0.2 + rand() * 0.6), w: 0, h: 0 }); await sleep(300); continue }
      if (profile.touch) {
        const targets = [...seen.pads, ...seen.zones]
        if (targets.length) {
          const tgt = targets[Math.floor(rand() * targets.length)], x = tgt.x + tgt.w * (0.3 + rand() * 0.4), y = tgt.y + tgt.h * (0.3 + rand() * 0.4)
          await finger('touchStart', [[x, y]]); await sleep(60)
          await finger('touchMove', [[x + (rand() - 0.5) * 120, y + (rand() - 0.5) * 120]]); await sleep(120 + rand() * 200)
          await finger('touchEnd')
        } else { // the game reads fingers itself: drag somewhere on the canvas
          const x = seen.vw * (0.1 + rand() * 0.8), y = seen.vh * (0.15 + rand() * 0.7)
          await finger('touchStart', [[x, y]]); await sleep(60)
          await finger('touchMove', [[x + (rand() - 0.5) * 160, y + (rand() - 0.5) * 160]]); await sleep(150)
          await finger('touchEnd')
        }
      } else if (seen.keys.length) {
        const k = seen.keys[Math.floor(rand() * seen.keys.length)]
        await page.keyboard.down(k).catch(() => {}); await sleep(80 + rand() * 250); await page.keyboard.up(k).catch(() => {})
      } else await page.mouse.click(seen.vw * (0.1 + rand() * 0.8), seen.vh * (0.15 + rand() * 0.7))
      await sleep(40)
    }
    const shotB = await page.screenshot()
    if (process.env.GATE_SHOTS) { const { writeFileSync } = await import('node:fs'); writeFileSync(`dist/gate-${id}-${profile.name.replace(/ /g, '-')}.png`, shotB); t.diagnostic(JSON.stringify({ reached, boardGame, ui: seen.ui, buttons: seen.buttons.map(b => b.text) })) }
    assert.ok(shotB.length > 6000, 'the screen is blank during play')
    // A board or card game may sit still while it waits for a tap, but it must have moved on from its first screen.
    assert.ok(!shotA.equals(shotB) || ((boardGame || quiet) && !shot0.equals(shotB)), 'the picture did not change in four seconds of play')

    // 4. One update has to be cheap enough for a phone.
    const cost = await page.evaluate(() => { const s = __shell.session; if (!s || !s.running) return null; s.stopLoop(); const t0 = performance.now(); for (let i = 0; i < 120; i++) s.step(); const ms = (performance.now() - t0) / 120; s.startLoop(); return ms })
    if (cost != null) { t.diagnostic(`${id}, ${profile.name}: ${cost.toFixed(2)} ms per update`); assert.ok(cost < STEP_MS, `one update takes ${cost.toFixed(1)} ms here, over the ${STEP_MS} ms limit, so it will stutter on a phone`) }

    // 5. Leaving has to work and clean up.
    await page.evaluate(() => { const s = __shell.session; if (s && s.running) s.ctx.exit() })
    await page.waitForFunction(() => document.querySelectorAll('canvas').length === 0, null, { timeout: 5000 })

    assert.deepEqual([...faults], [], 'layout')
    assert.deepEqual(errors, [], 'errors on the page')
  } finally { await ctx.close() }
}

// Three at a time: about four minutes for all the games, where one at a time takes eleven.
describe('quality gate', { concurrency: 3 }, () => {
  for (const id of ids) for (const profile of PROFILES) {
    if (profile.upright && orientation(id) === 'landscape') continue
    test(`${id}: ${profile.name}`, { timeout: 180000 }, t => run(id, profile, t))
  }
})
