// Emberwatch: keep the hearth alight in a mountain pass while the Rime drifts down.
import { COLS, ROWS, TOWERS, ORDER, MAPS, RULES, PERKS, FOES, FOX_LEVELS, foxStats, perkCost, towerStats } from './data.js'
import { Watch, TARGETS } from './sim.js'
import { createRenderer } from './render.js'
import { createSound } from './sound.js'
import { CSS } from './style.js'
import { STORY, CAST } from './story.js'

const starsIn = d => Object.values(d.stars).reduce((n, a) => n + a.reduce((x, y) => x + (y || 0), 0), 0)
const starsSpent = d => PERKS.reduce((n, p) => { for (let i = 0; i < (d.perks[p.id] || 0); i++) n += perkCost(i); return n }, 0)
const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n)
const key = (keys, pad) => ({ keys, pad: pad ? [pad] : undefined })

export default {
  id: 'emberwatch',
  saveVersion: 1,
  newSave: () => ({ run: null, stars: {}, best: {}, perks: {}, fox: 1, speed: 1, told: {}, met: [] }),
  describe(d) {
    const map = d.run && MAPS.find(m => m.id === d.run.map)
    return `${starsIn(d)} stars` + (map ? `, ${map.name} wave ${d.run.wave}` : '')
  },
  controls: {
    sets: {
      play: {
        actions: {
          up: key(['ArrowUp', 'KeyW'], 'UP'), down: key(['ArrowDown', 'KeyS'], 'DOWN'), left: key(['ArrowLeft', 'KeyA'], 'LEFT'), right: key(['ArrowRight', 'KeyD'], 'RIGHT'),
          select: { ...key(['Space', 'Enter'], 'A'), label: 'Build or choose' }, back: { ...key(['Backspace', 'KeyB'], 'B'), label: 'Close' },
          upgrade: { ...key(['KeyU'], 'X'), label: 'Upgrade' }, sell: { ...key(['KeyX'], 'LB'), label: 'Sell' }, target: { ...key(['KeyT'], 'R3'), label: 'Change aim' },
          flare: { ...key(['KeyF'], 'RB'), label: 'Flare' }, fox: { ...key(['KeyG'], 'L3'), label: 'Send Cinder' }, next: { ...key(['KeyN'], 'Y'), label: 'Next wave' }, speed: { ...key(['KeyQ'], 'BACK'), label: 'Speed' },
          b1: key(['Digit1']), b2: key(['Digit2']), b3: key(['Digit3']), b4: key(['Digit4']), b5: key(['Digit5']), b6: key(['Digit6']), b7: key(['Digit7']), b8: key(['Digit8']),
        },
      },
      menu: { ui: true },
    },
    start: 'menu',
  },

  async create(ctx) {
    // Stars and records count for the lowest difficulty a watch was played on.
    ctx.difficulty.onChange(d => { if (watch) watch.d = Math.min(watch.d, d.level); if (screen && screen.isHome) home() })
    const view3 = createRenderer(ctx.canvas), sound = createSound(ctx.audio), data = ctx.save.data
    const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.append(e); return e }
    // Buttons never take focus during play, so Space and Enter always mean "build here".
    const btn = (parent, html, run, cls) => { const b = el('button', cls, parent, html); b.type = 'button'; b.tabIndex = -1; b.onpointerdown = e => e.preventDefault(); b.onclick = () => { ctx.audio.play('click'); run() }; return b }
    el('style', '', ctx.ui, CSS)
    const icons = {}
    for (const t of ORDER) icons[t] = view3.icon(t)
    const foeIcons = {}
    for (const t in FOES) foeIcons[t] = view3.foeIcon(t, FOES[t])
    const faces = {}
    for (const who in CAST) faces[who] = view3.portrait(who)
    data.told = data.told || {}; data.met = data.met || [] // saves from before the story
    const heldMap = m => (data.stars[m.id] || []).some(Boolean)

    let nextKey = '', watch = null, screen = null, hud = null, panel = null, panelKey = null, ui = { sel: null, range: 0, flaring: false, browsing: false, fox: false }
    let cursor = { x: 1, y: 2 }, choice = null, speed = 1, time = 0, hudKey = '', endIn = 0, held = 0
    view3.setQuality(ctx.quality); view3.resize(ctx.view); view3.calm(ctx.settings.reducedMotion)

    // One line of advice at a time, gone with the watch. Replies to a tap jump the queue.
    let tips = [], tipLeft = 0
    const tip = text => { tips = [text, ...tips.filter(t => t !== text)]; tipLeft = 0 }
    function showTips(dt) {
      if ((tipLeft -= dt) > 0) return
      const text = tips.shift() || ''
      if (hud.tip.textContent !== text) { hud.tip.textContent = text; hud.tip.hidden = !text }
      if (text) tipLeft = 3.5
    }
    const commit = () => ctx.save.commit()
    const keep = () => { if (hud && watch && !watch.over && !watch.busy) data.run = watch.checkpoint() }
    const checkpoint = () => { keep(); commit() }
    const perkLevel = id => data.perks[id] || 0

    // ---------- menu screens
    function show(build) {
      closeHud()
      screen?.remove()
      screen = el('div', 'ew-screen hit', ctx.ui)
      build(screen)
      ctx.setControls('menu')
      ;(screen.querySelector('button.go') || screen.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true })
    }
    const menuBtn = (parent, html, run, cls) => { const b = el('button', cls, parent, html); b.type = 'button'; b.onclick = () => { ctx.audio.play('click'); run() }; return b }

    function preview(map) { watch = new Watch({ map: map.id, d: ctx.difficulty.level, rule: ctx.difficulty.mix(RULES) }, data.perks); view3.attach(watch) }

    function home() {
      sound.calm()
      const run = data.run && MAPS.find(m => m.id === data.run.map)
      preview(run || MAPS[0])
      const lit = MAPS.filter(heldMap).length
      show(s => {
        el('h1', '', s, 'EMBERWATCH')
        el('p', '', s, lit >= MAPS.length ? `All nine hearths are burning and the sun is back. Playing on <b>${ctx.difficulty.label}</b>.` : `The Long Night: <b>${lit} of ${MAPS.length}</b> hearths alight. Playing on <b>${ctx.difficulty.label}</b>.`)
        const grid = el('div', 'ew-maps ew-nine', s)
        MAPS.forEach((m, i) => {
          const open = i === 0 || heldMap(MAPS[i - 1]) || heldMap(m), got = (data.stars[m.id] || [])[ctx.difficulty.level] || 0
          const best = (data.best[m.id] || [])[ctx.difficulty.level]
          const b = menuBtn(grid, `<i>${i + 1}</i>${m.name}<b>${starText(got)}</b><small>${!open ? 'Hold ' + MAPS[i - 1].name + ' first' : best ? 'Best: wave ' + best : m.blurb}</small>`, () => begin(m), !run && open && !heldMap(m) && !grid.querySelector('.go') ? 'go' : '')
          b.disabled = !open
        })
        const row = el('div', 'row', s)
        if (run) menuBtn(row, `Continue<small>${run.name}, wave ${data.run.wave}</small>`, () => start(data.run), 'go')
        menuBtn(row, `Keepsakes<small>${starsIn(data) - starsSpent(data)} stars</small>`, keepsakes)
        menuBtn(row, `Field notes<small>${data.met.length} of ${Object.keys(FOES).length}</small>`, notes)
        menuBtn(row, 'How to play', help)
        menuBtn(row, 'Arcade menu', () => ctx.exit())
      })
      screen.isHome = true
    }

    // One line of the story at a time, with the speaker's face. Skip jumps to the end.
    function talk(title, lines, done) {
      let i = 0
      const page = () => show(s => {
        const [who, text] = lines[i], c = CAST[who], last = i === lines.length - 1
        el('div', 'ew-chapter', s, title)
        const box = el('div', 'ew-say', s)
        const img = el('img', '', box); img.src = faces[who]; img.alt = ''
        const words = el('div', '', box)
        el('b', '', words, c.name + (c.role ? `<small>${c.role}</small>` : ''))
        el('p', '', words, text)
        const row = el('div', 'row', s)
        menuBtn(row, last ? 'Go on' : 'Next', () => { if (++i < lines.length) page(); else done() }, 'go')
        if (!last) menuBtn(row, 'Skip', done)
      })
      page()
    }
    const chapter = map => `Chapter ${MAPS.indexOf(map) + 1} · ${STORY[map.id].title}`

    function notes() {
      show(s => {
        s.classList.add('ew-fill')
        el('h1', '', s, 'FIELD NOTES')
        const list = el('div', 'ew-notes', s)
        for (const t in FOES) {
          const f = FOES[t], met = data.met.includes(t), card = el('div', 'ew-note' + (met ? '' : ' unmet'), list)
          const img = el('img', '', card); img.src = foeIcons[t]; img.alt = ''
          el('div', '', card, met ? `<b>${f.name}</b>${f.boss ? ' · boss' : ''}<small>${f.tip || (t === 'mote' ? 'The Rime in its smallest shape. Weak alone, many together.' : 'Small and very quick. Slow them or they slip by.')}</small>` : '<b>Not met yet</b><small>Somewhere higher up the mountain.</small>')
        }
        menuBtn(el('div', 'row', s), 'Back', home, 'go')
      })
    }

    function begin(map) {
      const go = () => start({ map: map.id, d: ctx.difficulty.level })
      const fresh = () => { if (data.told[map.id]) return go(); data.told[map.id] = 1; commit(); talk(chapter(map), STORY[map.id].intro, go) }
      if (!data.run) return fresh()
      show(s => {
        el('h1', '', s, map.name.toUpperCase())
        el('p', '', s, 'Starting here gives up the watch you have in progress.')
        const row = el('div', 'row', s)
        menuBtn(row, 'Keep my watch', home, 'go')
        menuBtn(row, 'Start new', () => { data.run = null; commit(); fresh() })
      })
    }

    function help() {
      show(s => {
        el('h1', '', s, 'HOW TO PLAY')
        el('p', '', s, 'Tap an empty patch to build. Tap a tower to upgrade or sell it. Everything that reaches the hearth costs warmth, and at zero the fire goes out.')
        el('p', '', s, 'Upgrade a tower twice and it takes one of two final forms, and after that it can be Kindled once more. Flare, then a tap, burns and throws back a whole group. Fox, then a tap, sends Cinder to fight there. Calling a wave early pays extra embers.')
        el('p', '', s, 'Things that are both burning and slowed take extra damage. A Lantern Post speeds up the towers in its light and stops them freezing. Bells, Flares and Cinder bring up what tunnels and show what hides. Kilns cannot hit flyers; Ballistas hit them double.')
        el('p', '', s, 'Keyboard: arrows move, Space builds, 1 to 8 pick a tower, U upgrades, X sells, T changes aim, F flare, G send Cinder, N next wave, Q speed, Esc pause.')
        menuBtn(el('div', 'row', s), 'Back', home, 'go')
      })
    }

    function keepsakes() {
      show(s => {
        const free = starsIn(data) - starsSpent(data)
        el('h1', '', s, 'KEEPSAKES')
        el('p', '', s, `Stars won on the maps buy lasting help. You have <b>${free}</b> to spend.`)
        s.classList.add('ew-fill')
        const grid = el('div', 'ew-maps ew-perks', el('div', 'ew-scroll', s))
        for (const p of PERKS) {
          const l = perkLevel(p.id), cost = perkCost(l)
          menuBtn(grid, `${p.name}<small>${p.blurb}</small><b>${'●'.repeat(l)}${'○'.repeat(p.max - l)} <em>${l >= p.max ? 'Complete' : cost + (cost > 1 ? ' stars' : ' star')}</em></b>`, () => { data.perks[p.id] = l + 1; commit(); keepsakes() }).disabled = l >= p.max || free < cost
        }
        const row = el('div', 'row', s)
        menuBtn(row, 'Take all back', () => { data.perks = {}; commit(); keepsakes() })
        menuBtn(row, 'Back', home, 'go')
      })
    }

    function finish(won) {
      const map = watch.map, d = watch.d
      const best = data.best[map.id] || (data.best[map.id] = [0, 0, 0])
      best[d] = Math.max(best[d] || 0, watch.cleared)
      let stars = 0
      if (won) {
        const k = watch.warmth / watch.maxWarmth
        stars = k >= 0.9 ? 3 : k >= 0.5 ? 2 : 1
        const mine = data.stars[map.id] || (data.stars[map.id] = [0, 0, 0])
        mine[d] = Math.max(mine[d] || 0, stars)
        data.run = { ...watch.checkpoint(), endless: true }
      } else data.run = null
      const firstWin = won && !data.told[map.id + '+']
      if (firstWin) data.told[map.id + '+'] = 1
      commit()
      sound.calm()
      const final = watch, ended = won && map === MAPS[MAPS.length - 1]
      const result = () => show(s => {
        el('h1', '', s, ended ? 'SUNRISE' : won ? 'THE HEARTH HOLDS' : 'THE FIRE IS OUT')
        if (ended) el('p', '', s, 'All nine hearths are alight and the Long Night is over. The fires still want watching: every map can be held again on Hard and Brutal, or for as long as you can stand in endless waves.')
        el('p', '', s, won ? `${map.name} held through ${final.cleared} waves with ${final.warmth} of ${final.maxWarmth} warmth left.` : `The Rime broke through on wave ${final.wave} of ${final.endless ? 'the endless night' : final.total}. ${tipFor(final)}`)
        if (won) el('p', '', s, `<b style="font-size:30px;color:#ffd27a">${starText(stars)}</b>`)
        const top = [...final.towers].sort((a, b) => b.kills - a.kills)[0]
        el('p', '', s, `${final.felled} spirits felled${top?.kills ? ` · best tower: ${TOWERS[top.type].name}, ${top.kills}` : ''} · Cinder level ${final.foxLevel}`)
        const row = el('div', 'row', s)
        if (won) {
          menuBtn(row, 'Next map<small>Choose your next watch</small>', () => { data.run = null; commit(); home() }, 'go')
          menuBtn(row, 'Stay on watch<small>Endless waves</small>', () => start(data.run))
        } else menuBtn(row, 'Try again', () => start({ map: map.id, d }), 'go')
        menuBtn(row, 'Maps', () => { if (won) { data.run = null; commit() } home() })
      })
      if (firstWin) talk(chapter(map), STORY[map.id].outro, result); else result()
    }
    const tipFor = w => ['Bells slow a whole stretch of trail; put one where the path bends.', 'Build beside bends, where a tower can reach the trail twice.', 'Save the Flare for the thickest knot of the wave.', 'A few upgraded towers beat many small ones late on.'][w.wave % 4]

    // ---------- play
    function start(run) {
      screen?.remove(); screen = null
      watch = new Watch({ ...run, d: Math.min(run.d || 0, ctx.difficulty.level), rule: ctx.difficulty.mix(RULES) }, data.perks); view3.attach(watch)
      data.run = watch.checkpoint(); commit()
      speed = data.speed || 1; endIn = 0; hudKey = ''; nextKey = ''; ui = { sel: null, range: 0, flaring: false, browsing: false, fox: false }
      openHud()
      ctx.setControls('play')
      sound.calm()
      // start the cursor on a free patch near the middle of the trail
      let found = null
      for (let r = 0; r < COLS && !found; r++) for (let x = 0; x < COLS && !found; x++) for (let y = 0; y < ROWS; y++) if (Math.abs(x - 7) + Math.abs(y - 4) === r && watch.canBuild(x, y)) { found = { x, y }; break }
      cursor = found || cursor
      tips = []; if (!watch.wave) tip('Build beside the trail, then press Start wave.')
    }

    function openHud() {
      closeHud()
      const catcher = el('div', 'ew-catch hit', ctx.ui)
      catcher.onclick = e => {
        const c = view3.toCell(e.clientX, e.clientY)
        if (ui.flaring) return cast(c.x, c.y)
        // Tapping Cinder picks it up; tapping it again gets at the ground underneath.
        const onFox = Math.hypot(c.x - watch.fox.x, c.y - watch.fox.y) < 0.5
        if (ui.fox && !onFox) return sendFox(c.x, c.y)
        if (!ui.fox && onFox && !watch.towerAt(Math.floor(c.x), Math.floor(c.y))) return armFox()
        ui.fox = false
        const x = Math.floor(c.x), y = Math.floor(c.y)
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return select(null)
        if (ui.sel && ui.sel.cx === x && ui.sel.cy === y) return select(null)
        select(x, y)
      }
      const top = el('div', 'ew-top', ctx.ui)
      hud = { catcher, top, warm: el('div', 'ew-chip warm', top), gold: el('div', 'ew-chip gold', top), wave: el('div', 'ew-chip', top) }
      el('div', 'ew-gap', top)
      hud.speed = btn(top, '1×', () => cycleSpeed(), 'hit')
      hud.fox = btn(top, 'Fox', () => armFox(), 'hit')
      hud.flare = btn(top, 'Flare', () => armFlare(), 'hit')
      hud.coming = el('div', 'ew-coming', ctx.ui)
      hud.banner = el('div', 'ew-banner', ctx.ui)
      hud.next = btn(top, 'Start wave', () => callWave(), 'hit ew-next')
      hud.tip = el('div', 'ew-tip', ctx.ui)
      hud.tip.hidden = true
    }
    function closeHud() {
      hud?.catcher.remove(); hud?.top.remove(); hud?.tip.remove(); hud?.coming.remove(); hud?.banner.remove(); hud = null
      panel?.remove(); panel = null; panelKey = null
      ui.sel = null; ui.range = 0; ui.flaring = false; ui.fox = false; choice = null
      tips = []; tipLeft = 0
    }

    const cycleSpeed = () => { data.speed = speed = speed % 3 + 1 }
    // Cinder goes where you point: arm with the button (or tap the fox), then tap the spot.
    function armFox() {
      if (ui.fox) { ui.fox = false; return }
      select(null); ui.fox = true
      const lv = watch.foxLevel
      tip(`Cinder, level ${lv}${lv < 5 ? ` (${watch.fox.xp}/${FOX_LEVELS[lv]} to grow)` : ''}. ${ctx.input.device === 'touch' ? 'Tap' : 'Click, or move and press Space,'} where to go.`)
    }
    function sendFox(x, y) { if (watch.sendFox(x, y)) { ui.fox = false; keep(); tips = []; tipLeft = 0 } }
    const callWave = () => { if (watch.callWave()) keep() }
    function armFlare() {
      if (watch.flareWait > 0) return
      ui.flaring = !ui.flaring; ui.fox = false; select(null, undefined, true)
      if (ui.flaring) tip(ctx.input.device === 'touch' ? 'Tap where the Flare should land' : 'Click, or move and press Space, to land the Flare')
    }
    function cast(x, y) { if (watch.flare(x, y)) { select(null); ctx.input.rumble(0.8, 90) } }

    function select(x, y, leaveFlare) {
      choice = null; ui.browsing = false
      if (x === null) ui.sel = null
      else { ui.sel = { cx: x, cy: y }; cursor = { x, y }; ui.flaring = false; ui.fox = false }
      if (!leaveFlare && x === null) ui.flaring = ui.fox = false
      panelKey = null
      renderPanel()
    }

    function pickCard(type) {
      if (!ui.sel || !watch.canBuild(ui.sel.cx, ui.sel.cy)) return
      if (choice !== type) { choice = type; panelKey = null; return renderPanel() }
      if (watch.build(type, ui.sel.cx, ui.sel.cy)) { checkpoint(); select(null) } else { ctx.audio.play('error'); tip('Not enough embers yet') }
    }
    function doUpgrade(t, which) {
      if (watch.upgrade(t, which)) { if (t.level === 5) data.kindles = (data.kindles || 0) + 1; checkpoint(); panelKey = null; renderPanel() } else { ctx.audio.play('error'); tip('Not enough embers yet') }
    }
    function doSell(t) { watch.sell(t); checkpoint(); select(null) }
    function aimNext(t) { t.mode = (t.mode + 1) % TARGETS.length; keep(); panelKey = null; renderPanel() }

    function renderPanel() {
      if (!hud) return
      const s = ui.sel, t = s && watch.towerAt(s.cx, s.cy), free = s && watch.canBuild(s.cx, s.cy)
      const next = t && watch.nextUpgrade(t), costs = next ? next.specs ? next.specs.map(p => p.cost) : [next.cost] : []
      // rebuild only when something it shows has changed
      const id = !s ? '' : t ? `t${s.cx},${s.cy},${t.level},${t.mode},${costs.map(c => watch.embers >= c)}` : free ? `f${s.cx},${s.cy},${choice},${ORDER.map(k => watch.embers >= TOWERS[k].cost)}` : ''
      ui.range = t ? t.s.range : choice && free ? towerStats(choice, 1).range : 0
      if (id === panelKey) return
      panelKey = id
      panel?.remove(); panel = null
      if (!id) return
      panel = el('div', 'ew-panel hit' + (s.cy >= ROWS / 2 ? ' top' : ''), ctx.ui)
      if (free) {
        const row = el('div', 'ew-row', panel)
        ORDER.forEach((k, i) => {
          const T = TOWERS[k]
          btn(row, `<img src="${icons[k]}" alt=""><span>${T.short || T.name}</span><small>${T.cost}${ctx.input.device === 'keys' ? ' · ' + (i + 1) : ''}</small>`, () => pickCard(k), 'ew-card' + (choice === k ? ' on' : '') + (watch.embers < T.cost ? ' poor' : ''))
        })
        if (choice) {
          const line = el('div', 'ew-row', panel)
          el('div', 'ew-text', line, `<b>${TOWERS[choice].name}.</b> ${TOWERS[choice].blurb}`)
          btn(line, 'Build', () => pickCard(choice), 'go' + (watch.embers < TOWERS[choice].cost ? ' poor' : ''))
        } else el('div', 'ew-text', panel, 'Pick a tower to see its reach.')
        return
      }
      const T = TOWERS[t.type], spec = t.spec && T.specs.find(p => p.id === t.spec)
      const stat = t.s.income ? `Pays ${Math.round(t.s.income * (1 + 0.12 * perkLevel('honey')))} a wave` : t.type === 'lantern' ? `Lights ${watch.towers.filter(o => o !== t && Math.hypot(o.cx - t.cx, o.cy - t.cy) <= t.s.range + 0.01).length} towers` : t.lit ? 'in lantern light' : ''
      el('div', 'ew-text', panel, `<b>${spec ? spec.name : T.name}</b> · ${t.level >= 5 ? 'kindled' : spec ? 'final form' : 'level ' + t.level}${stat ? ' · ' + stat : ''}${t.kills ? ' · ' + t.kills + ' felled' : ''}<br>${next?.specs ? 'Choose its final form.' : spec ? spec.blurb : T.blurb}`)
      const row = el('div', 'ew-row', panel)
      if (next?.specs) next.specs.forEach((p, i) => btn(row, `${p.name}<small>${p.blurb}</small><small>${p.cost} embers</small>`, () => doUpgrade(t, i), 'go' + (watch.embers < p.cost ? ' poor' : '')).style.maxWidth = '190px')
      else if (next) btn(row, `${next.kindle ? 'Kindle' : 'Upgrade'}<small>${next.cost} embers</small>`, () => doUpgrade(t), 'go' + (watch.embers < next.cost ? ' poor' : ''))
      if (t.s.cd && t.type !== 'bell' && t.type !== 'lantern') btn(row, `Aim<small>${TARGETS[t.mode]}</small>`, () => aimNext(t))
      btn(row, `Sell<small>+${watch.value(t)}</small>`, () => doSell(t))
      btn(row, '✕', () => select(null))
    }

    function refreshHud() {
      const w = watch, early = w.earlyPay()
      const last = !w.endless && w.wave >= w.total
      const k = `${w.warmth},${Math.floor(w.embers)},${w.wave},${speed},${Math.ceil(w.flareWait)},${ui.flaring},${ui.fox},${w.foxLevel},${w.queue.length > 0},${early},${last}`
      if (k === hudKey) return
      hudKey = k
      hud.warm.textContent = `♥ ${w.warmth}`
      hud.gold.textContent = `◆ ${Math.floor(w.embers)}`
      hud.wave.textContent = `Wave ${w.wave}${w.endless ? '' : '/' + w.total}`
      hud.speed.textContent = `${speed}×`
      hud.flare.textContent = w.flareWait > 0 ? `Flare ${Math.ceil(w.flareWait)}` : 'Flare'
      hud.flare.disabled = w.flareWait > 0
      hud.flare.classList.toggle('on', ui.flaring)
      hud.fox.classList.toggle('on', ui.fox)
      hud.fox.textContent = `Fox ${w.foxLevel}`
      hud.next.disabled = w.queue.length > 0 || last
      hud.next.textContent = !w.wave ? 'Start wave' : early ? `Next +${early} · ${Math.ceil(w.countdown)}s` : 'Next wave'
    }

    // What is on its way, shown between waves.
    function showComing() {
      const calm = !watch.busy && !ui.sel
      const k = calm ? watch.wave + ',' + watch.endless + ',' + ctx.difficulty.step : ''
      if (k === nextKey) return
      nextKey = k
      const list = k && watch.preview()
      hud.coming.hidden = !list
      if (list) hud.coming.innerHTML = 'Coming: ' + list.map(([t, n]) => `<span><img src="${foeIcons[t]}" alt="${FOES[t].name}">${n}</span>`).join('')
    }
    function banner(text, big) {
      const b = hud.banner
      b.textContent = text; b.className = 'ew-banner' + (ctx.settings.reducedMotion ? ' calm' : '') + (big ? ' big' : '')
      void b.offsetWidth; b.classList.add('show')
    }

    function input() {
      const i = ctx.input
      let dx = i.pressed('right') - i.pressed('left'), dy = i.pressed('down') - i.pressed('up')
      // holding a direction repeats
      const hx = i.down('right') - i.down('left'), hy = i.down('down') - i.down('up')
      if (hx || hy) { if (++held > 18 && held % 5 === 0) { dx = hx; dy = hy } } else held = 0
      if (dx || dy) {
        cursor = { x: Math.max(0, Math.min(COLS - 1, cursor.x + dx)), y: Math.max(0, Math.min(ROWS - 1, cursor.y + dy)) }
        const flaring = ui.flaring
        ui.sel = { cx: cursor.x, cy: cursor.y }; choice = null; panelKey = null; ui.flaring = flaring
        if (flaring) ui.range = watch.flarePower().radius
        else if (ui.fox) ui.range = foxStats(watch.foxLevel).range
        else { // show the cursor and any reach, without opening the build cards until asked
          panel?.remove(); panel = null; ui.range = watch.towerAt(cursor.x, cursor.y)?.s.range || 0; ui.browsing = true
          if (watch.towerAt(cursor.x, cursor.y)) { ui.browsing = false; renderPanel() }
        }
      }
      if (i.pressed('select')) {
        if (ui.flaring) cast(cursor.x + 0.5, cursor.y + 0.5)
        else if (ui.fox) { sendFox(cursor.x + 0.5, cursor.y + 0.5); select(null) }
        else if (!ui.sel || ui.browsing) { ui.browsing = false; select(cursor.x, cursor.y) }
        else {
          const t = watch.towerAt(ui.sel.cx, ui.sel.cy)
          if (t) { if (watch.nextUpgrade(t) && !watch.nextUpgrade(t).specs) doUpgrade(t) }
          else if (choice) pickCard(choice)
          else if (watch.canBuild(ui.sel.cx, ui.sel.cy)) pickCard(ORDER[0])
        }
      }
      ORDER.forEach((k, n) => { if (i.pressed('b' + (n + 1))) { if (!ui.sel) ui.sel = { cx: cursor.x, cy: cursor.y }; ui.browsing = false; const t = watch.towerAt(ui.sel.cx, ui.sel.cy); if (t && watch.nextUpgrade(t)?.specs && n < 2) doUpgrade(t, n); else pickCard(k) } })
      const t = ui.sel && watch.towerAt(ui.sel.cx, ui.sel.cy)
      if (i.pressed('upgrade') && t) doUpgrade(t, 0)
      if (i.pressed('sell') && t) doSell(t)
      if (i.pressed('target') && t) aimNext(t)
      // on a controller the d-pad cycles cards once they're open
      if (i.pressed('back')) select(null)
      if (i.pressed('flare')) { if (ui.flaring) cast(cursor.x + 0.5, cursor.y + 0.5); else { armFlare(); if (ui.flaring) { ui.sel = { cx: cursor.x, cy: cursor.y }; ui.range = watch.flarePower().radius } } }
      if (i.pressed('next')) callWave()
      if (i.pressed('fox')) { if (ui.fox) { sendFox(cursor.x + 0.5, cursor.y + 0.5); select(null) } else { armFox(); ui.sel = { cx: cursor.x, cy: cursor.y }; ui.browsing = true; ui.range = foxStats(watch.foxLevel).range } }
      if (i.pressed('speed')) cycleSpeed()
    }

    home()

    return {
      update(dt) {
        if (!hud) return
        input()
        if (!watch) return
        for (let n = 0; n < speed && !watch.over; n++) watch.step(dt)
        for (const e of watch.events.splice(0)) {
          view3.react(e); sound.event(e)
          if (e.k === 'wave') {
            banner(e.boss ? e.name.toUpperCase() : `WAVE ${e.n}`, e.boss)
            const mid = STORY[watch.map.id].mid, line = !watch.endless && (e.boss && e.n === watch.total && mid.boss || mid[e.n])
            if (line) tips.push(line[1])
            for (const q of watch.queue) if (!data.met.includes(q.type)) data.met.push(q.type)
          } else if (e.k === 'rekindle') banner('THE COALS CATCH')
          else if (e.k === 'hush') tips.push('The Hush falters, and calls a guard out of the snow.')
          else if (e.k === 'level') data.fox = Math.max(data.fox || 1, e.n)
          if (e.k === 'tip') tips.push(e.text)
          else if (e.k === 'wave') { sound.fight(e.boss); }
          else if (e.k === 'clear') { sound.calm(); const best = data.best[watch.map.id] || (data.best[watch.map.id] = [0, 0, 0]); best[watch.d] = Math.max(best[watch.d] || 0, e.n); checkpoint() }
          else if (e.k === 'leak') ctx.input.rumble(0.7, 100)
          else if (e.k === 'won' || e.k === 'lost') { endIn = 1.6; data.run = null; if (e.k === 'won') data.run = { ...watch.checkpoint(), endless: true }; commit() }
        }
        if (watch.over) { if ((endIn -= dt) <= 0) { const won = watch.over === 'won'; finish(won) } return }
        if (!ui.browsing) renderPanel()
        showComing()
        refreshHud()
        showTips(dt)
      },
      render(alpha, frameDt) {
        time += frameDt
        view3.draw(screen ? 0 : alpha, frameDt, time, ui)
      },
      resize(v) { view3.resize(v); panelKey = null },
      setQuality(q) { view3.setQuality(q) },
      beforeSave: keep,
      gate: { phase: () => !hud ? 'menu' : watch && watch.over ? 'over' : 'play', watch: () => watch, box: () => view3.box },
      pauseItems: () => hud ? [
        { label: 'Restart this map', run() { start({ map: watch.map.id, d: watch.d }) } },
        { label: 'Choose a map', run() { keep(); commit(); home() } },
      ] : [],
      destroy() { view3.destroy(); watch = null },
    }
  },
}
