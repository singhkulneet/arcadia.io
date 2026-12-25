// Brasswake: a first-person shooter. This file runs the menus and the match around sim.js (rules), ai.js (computer
// soldiers), view.js (picture), hud.js (what is drawn over it) and online.js (a friend on another device).
import { createMatch, step, noInput, trace, aimDir, useTarget, seeded, leader } from './sim.js'
import { clear } from './world.js'
import { View } from './view.js'
import { createHud } from './hud.js'
import { createScreens, starKey } from './screens.js'
import { createSound } from './sound.js'
import { createOnline } from './online.js'
import { maps, mapById } from './maps.js'
import { WEAPONS, weapon, isPrimary, MODES, TEAMS, BOT_NAMES, BOT_GUNS, BOT_SKILL, MATE_SKILL, ZOMBIE_RULES, PLAYER, POWERUPS, PERKS, levelOf, unlocked } from './data.js'
import { el } from './dom.js'
import { MISSIONS, CAST, DEADWAKE_RADIO } from './story.js'
import { CSS } from './style.js'

const newStats = () => ({ games: 0, wins: 0, kills: 0, deaths: 0, heads: 0, knife: 0, nade: 0, caps: 0, returns: 0, zkills: 0, bestWave: 0, bestStreak: 0, longest: 0, bestKills: 0, hardWins: 0, ctfWins: 0, dmWins: 0, waves: 0, onlineGames: 0 })
const newSave = () => ({ xp: 0, primary: 'kestrel', secondary: 'sparrow', size: 4, ffa: 8, squad: 1, hints: 0, last: { mode: 'tdm', map: 'drydock', dm: 'tdm' }, opts: { sens: 1, invert: false, auto: true, assist: true, blood: true }, stars: {}, stats: newStats() })

const controls = {
  sets: {
    play: {
      touches: true, mouse: true,
      actions: {
        fire: { keys: ['Mouse0', 'KeyJ'], pad: ['RT'], label: 'Fire' },
        ads: { keys: ['Mouse2', 'KeyK'], pad: ['LT'], label: 'Aim down the sights' },
        jump: { keys: ['Space'], pad: ['A'], label: 'Jump' },
        sprint: { keys: ['ShiftLeft', 'ShiftRight'], pad: ['L3'], label: 'Sprint' },
        reload: { keys: ['KeyR'], pad: ['X'], label: 'Reload' },
        swap: { keys: ['KeyQ', 'Digit1', 'Digit2'], pad: ['Y'], label: 'Swap guns' },
        nade: { keys: ['KeyG'], pad: ['RB'], label: 'Throw a grenade' },
        melee: { keys: ['KeyV', 'KeyF'], pad: ['B', 'R3'], label: 'Knife' },
        use: { keys: ['KeyE'], pad: ['X'], label: 'Buy or use (Deadwake)' },
      },
      axes: {
        moveX: { neg: ['KeyA'], pos: ['KeyD'], pad: 'LX', label: 'Move' },
        moveY: { neg: ['KeyW'], pos: ['KeyS'], pad: 'LY' },
        lookX: { neg: ['ArrowLeft'], pos: ['ArrowRight'], pad: 'RX', label: 'Look (or the mouse)' },
        lookY: { neg: ['ArrowUp'], pos: ['ArrowDown'], pad: 'RY' },
      },
      touch: { left: { type: 'stick', x: 'moveX', y: 'moveY' } },
    },
    menu: { ui: true },
  },
  start: 'menu',
}

const lerp = (a, b, t) => a + (b - a) * t
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
const REACH = { rifle: 100, smg: 42, shotgun: 15, sniper: 220, lmg: 100, pistol: 42, launcher: 70, special: 70 }

async function create(ctx) {
  const style = document.createElement('style'); style.textContent = CSS
  const root = el('div.bw-root')
  ctx.ui.append(style, root)
  const { input, audio } = ctx

  const save = ctx.save.data
  const base = newSave()
  for (const k in base) if (save[k] === undefined) save[k] = base[k]
  for (const k of ['last', 'opts', 'stats']) for (const j in base[k]) if (save[k][j] === undefined) save[k][j] = base[k][j]
  if (!WEAPONS.some(w => w.id === save.primary && isPrimary(w))) save.primary = 'kestrel'
  if (!WEAPONS.some(w => w.id === save.secondary && !isPrimary(w))) save.secondary = 'sparrow'
  if (!maps().some(m => m.id === save.last.map)) save.last.map = 'drydock'
  if (!MODES[save.last.mode]) save.last.mode = 'tdm'
  if (!save.story || typeof save.story !== 'object') save.story = { done: 0, stars: {} }
  if (!save.story.stars) save.story.stars = {}
  save.story.done = Math.max(0, Math.min(MISSIONS.length, save.story.done | 0))

  const view = new View(ctx)
  const sound = createSound(audio)
  const hud = createHud(root, ctx)
  const skill = ctx.difficulty.mix(BOT_SKILL), zrules = ctx.difficulty.mix(ZOMBIE_RULES)

  let state = 'menu'            // menu | play | over
  let m = null, me = null, cfg = null
  let menuT = 0, shown = null, overT = 0, lastDevice = '', warmN = 0, groanT = 2, seedN = (Date.now() & 0xffff) + 1
  const myIn = noInput(), look = { x: 0, y: 0 }, fingers = new Map(), d = {}, aim = { yaw: 0, pitch: 0 }
  let adsOn = false, knifeT = 0, autoT = 0, lastAds = false, shotSounds = 0, wait = null

  const screens = createScreens(root, {
    save, sound: n => audio.play(n), device: () => input.device, exit: () => ctx.exit(), commit: () => ctx.save.commit(),
    preview(mapId, mode) { const key = mapId + ':' + (mode === 'zom' ? 'z' : 'd'); if (shown !== key) { shown = key; view.setMap(mapById(mapId), mode === 'zom' ? 'zom' : 'tdm') } sound.music(mode === 'zom' ? 'dead' : 'menu') },
    config, start, mission, online: () => online.home(),
  })

  /** Who plays in a match of this mode on this map. */
  function config(mode, mapId, extra = {}) {
    const r = seeded(seedN += 7919), names = [...BOT_NAMES].sort(() => r() - 0.5), guns = [...BOT_GUNS].sort(() => r() - 0.5)
    const meP = { name: 'You', team: 0, human: true, primary: save.primary, secondary: save.secondary }
    const bot = (team, rival, i) => ({ name: names[i % names.length], team, rival, skill: rival ? skill : MATE_SKILL, primary: guns[i % guns.length], secondary: 'sparrow' })
    const players = [meP]
    if (mode === 'zom') for (let i = 0; i < save.squad; i++) players.push(bot(0, false, i))
    else if (mode === 'ffa') for (let i = 1; i < save.ffa; i++) players.push(bot(i % 2, true, i))
    else { for (let i = 1; i < save.size; i++) players.push(bot(0, false, i)); for (let i = 0; i < save.size; i++) players.push(bot(1, true, i + 8)) }
    return { mode, map: mapId, seed: Math.floor(r() * 1e9) + 1, players, ...extra }
  }

  /** A campaign mission: an ordinary match with its own squads, limits and lines. Later missions field sharper rivals. */
  function mission(i) {
    const ms = MISSIONS[i], r = seeded(seedN += 7919), names = [...BOT_NAMES].filter(n => n !== 'Reyes' && n !== 'Okafor' && n !== 'Quill').sort(() => r() - 0.5), guns = [...BOT_GUNS].sort(() => r() - 0.5)
    const hard = BOT_SKILL[2], sharp = Object.fromEntries(Object.keys(skill).map(k => [k, skill[k] + (hard[k] - skill[k]) * ms.edge]))
    const players = [{ name: 'You', team: 0, human: true, primary: save.primary, secondary: save.secondary }]
    for (let k = 0; k < ms.mates; k++) players.push({ name: k === 0 ? 'Reyes' : ms.id === 'last-light' && k === 1 ? 'Varga' : names[k], team: 0, rival: false, skill: MATE_SKILL, primary: k === 0 ? 'orrin' : guns[k % guns.length], secondary: 'sparrow' })
    if (ms.mode !== 'zom') for (let k = 0; k < ms.rivals; k++) players.push({ name: ms.boss && k === 0 ? 'Halloran' : names[k + 8], team: 1, rival: true, skill: ms.boss && k === 0 ? { ...sharp, rivalHp: 240 } : sharp, primary: ms.boss && k === 0 ? 'anvil' : guns[(k + 5) % guns.length], secondary: 'sparrow' })
    return { mode: ms.mode, map: ms.map, seed: Math.floor(r() * 1e9) + 1, players, limit: ms.limit, time: ms.time, goalWave: ms.goalWave, story: i }
  }
  const told = new Set()
  /** Says a mission's radio line once. */
  function say(key) {
    const ms = cfg && cfg.story != null ? MISSIONS[cfg.story] : null, line = ms ? ms.radio[key] : null
    if (!line || told.has(key)) return
    told.add(key); hud.radio(CAST[line[0]], line[1]); audio.play('click', { volume: 0.35 })
  }

  function start(c) {
    cfg = c; told.clear()
    const map = mapById(c.map)
    m = createMatch({ mode: c.mode, map, seed: c.seed, players: c.players, zrules, client: !!c.client, limit: c.limit, time: c.time, goalWave: c.goalWave })
    me = m.players[c.me || 0]
    const key = c.map + ':' + (c.mode === 'zom' ? 'z' : 'd') + ':' + c.mode
    if (shown !== key) { shown = key; view.setMap(map, c.mode) }
    hud.setMap(map); hud.show(true); screens.hide()
    state = 'play'; overT = 0; warmN = 0; adsOn = false; fingers.clear(); Object.assign(myIn, noInput()); groanT = 2
    ctx.setControls('play'); lastDevice = ''
    sound.music(c.mode === 'zom' ? 'dead' : 'fight'); audio.intensity(0.5)
    if (save.hints < 2) { save.hints++; hud.hint(input.device === 'touch' ? (save.opts.auto ? 'Left thumb moves. Drag on the right to aim. Rest your sights on an enemy and the gun fires by itself.' : 'Left thumb moves. Drag on the right to aim, and hold FIRE to shoot. You can drag from FIRE to aim while shooting.') : 'Click to take the mouse. W A S D move, click fires, right click aims, R reloads, Q swaps guns.', 7) }
    if (c.mode === 'zom' && c.story == null) hud.hint('The dead are coming. Earn pay with every hit, then buy guns at the glowing boards on the walls.', 7)
  }

  function toMenu() {
    state = 'menu'; m = null; me = null; hud.show(false); ctx.setControls('menu'); if (wait) { wait.remove(); wait = null }
    screens.title()
  }

  // ---- reading the controls

  function touchInput() {
    let dx = 0, dy = 0
    const held = {}
    for (const t of input.touches) {
      let f = fingers.get(t.id)
      if (t.fresh || !f) {
        const pad = hud.pads.find(p => Math.hypot(t.startX - p.x, t.startY - p.y) <= p.r)
        f = { role: pad ? pad.id : 'look', x: t.x, y: t.y, fresh: true }; fingers.set(t.id, f)
      }
      if (f.role === 'look' || f.role === 'fire' || f.role === 'aim') { dx += t.x - f.x; dy += t.y - f.y }
      f.x = t.x; f.y = t.y
      if (t.up) { fingers.delete(t.id); if (f.role !== 'look') hud.press(f.role, false); continue }
      if (f.role !== 'look') { held[f.role] = f.fresh ? 2 : 1; if (f.fresh && f.role !== 'aim') hud.press(f.role, true) }
      f.fresh = false
    }
    for (const id of fingers.keys()) if (!input.touches.some(t => t.id === id)) { const f = fingers.get(id); if (f.role !== 'look') hud.press(f.role, false); fingers.delete(id) } // the pause screen took them
    if (held.aim === 2) { adsOn = !adsOn; hud.press('aim', adsOn) }
    return { dx, dy, held }
  }

  /** The enemy nearest the middle of the sights, for aim help: sets d.who, d.ang, d.dist. */
  function nearSights(cone) {
    const dir = aimDir(me.yaw, me.pitch, d), ex = me.x, ey = me.y + PLAYER.eye, ez = me.z
    let best = null, ba = cone, bd = 0
    const tryOne = (o, s) => {
      const x = o.x - ex, y = o.y + 1.15 * s - ey, z = o.z - ez, dist = Math.hypot(x, y, z)
      if (dist > 75 || dist < 0.5) return
      const ang = Math.acos(Math.min(1, (x * dir.x + y * dir.y + z * dir.z) / dist))
      if (ang < ba && clear(m.world, ex, ey, ez, o.x, o.y + 1.15 * s, o.z)) { best = o; ba = ang; bd = dist }
    }
    for (const o of m.players) if (o.alive && o !== me && (!m.teams || o.team !== me.team)) tryOne(o, 1)
    for (const q of m.zombies) if (q.alive && q.rise < 0.5) tryOne(q, q.scale)
    return best ? { who: best, ang: ba, dist: bd, s: best.scale || 1 } : null
  }

  function readInput(dt) {
    const dev = input.device, o = save.opts, inp = myIn
    const g = me.guns[me.cur], w = weapon(g.id), zoom = 1 / lerp(1, w.zoom, me.ads)
    const helped = dev !== 'keys' && o.assist ? ctx.difficulty.assist : 0
    me.assist = helped * 0.7
    inp.mx = input.axis('moveX'); inp.mf = -input.axis('moveY')
    inp.reload = input.pressed('reload'); inp.swap = input.pressed('swap'); inp.nade = input.pressed('nade'); inp.melee = input.pressed('melee'); inp.jump = input.down('jump')
    inp.use = input.down('use') || hud.useTap; hud.useTap = false
    inp.fire = input.down('fire'); inp.ads = input.down('ads'); inp.sprint = input.down('sprint') || (dev === 'pad' && inp.mf > 0.95)
    let dyaw = 0, dpitch = 0, looking = false
    const inv = o.invert ? -1 : 1
    if (dev === 'touch') {
      const t = touchInput()
      dyaw = -t.dx * 0.0056 * o.sens * zoom; dpitch = -t.dy * 0.0046 * o.sens * zoom * inv; looking = !!(t.dx || t.dy)
      if (t.held.fire) inp.fire = true
      if (t.held.jump) inp.jump = true
      if (t.held.reload === 2) inp.reload = true
      if (t.held.swap === 2) inp.swap = true
      if (t.held.nade === 2) inp.nade = true
      if (t.held.melee === 2) inp.melee = true
      inp.ads = adsOn
      inp.sprint = inp.mf > 0.93 && !adsOn
    } else {
      fingers.clear()
      const mx = input.drag('lookX'), my = input.drag('lookY')
      if (mx || my) { dyaw = -mx * 0.0023 * o.sens * zoom; dpitch = -my * 0.0023 * o.sens * zoom * inv; looking = true }
      else { const ax = input.axis('lookX'), ay = input.axis('lookY'); if (ax || ay) { dyaw = -ax * Math.abs(ax) * 3.1 * dt * o.sens * zoom; dpitch = -ay * Math.abs(ay) * 2 * dt * o.sens * zoom * inv; looking = true } }
    }
    if (inp.swap) { adsOn = false; hud.press('aim', false) }
    // aim help, on thumbs only: slow the sights on a target, lean towards it, and snap when the sights come up
    if (helped > 0 && me.alive) {
      const n = nearSights(0.3)
      if (n) {
        const wide = 0.05 + 0.5 / (n.dist + 2)
        if (n.ang < wide * 1.6) { dyaw *= 1 - 0.5 * helped; dpitch *= 1 - 0.5 * helped }
        const wantYaw = Math.atan2(-(n.who.x - me.x), -(n.who.z - me.z)), wantPitch = Math.atan2(n.who.y + 1.2 * n.s - me.y - PLAYER.eye, Math.hypot(n.who.x - me.x, n.who.z - me.z))
        const snap = inp.ads && !lastAds && n.ang < 0.26 ? 0.75 * helped : 0
        const pull = n.ang < 0.2 && (looking || Math.hypot(inp.mx, inp.mf) > 0.2 || inp.fire) ? Math.min(1, helped * 2.6 * dt * (1.2 - n.ang / 0.2)) : 0
        const k = Math.max(snap, pull)
        if (k > 0) { dyaw += wrap(wantYaw - me.yaw - dyaw) * k; dpitch += (wantPitch - me.pitch - dpitch) * k }
      }
    }
    lastAds = inp.ads
    inp.dyaw = dyaw; inp.dpitch = dpitch; look.x = dyaw; look.y = dpitch
    // auto fire: shoot when the sights rest on an enemy in range
    if (dev === 'touch' && o.auto && me.alive && !me.down && m.phase === 'live') {
      aimDir(me.yaw + dyaw, me.pitch + dpitch, d)
      const h = trace(m, me, me.x, me.y + PLAYER.eye, me.z, d, REACH[w.cls])
      if (h.who && !(w.shell && h.t < 6)) autoT = 0.12; else autoT -= dt
      if (autoT > 0 && me.reloadT <= 0) inp.fire = true
    }
    // on thumbs the knife comes out by itself when an enemy is in arm's reach and in the sights
    if (dev === 'touch' && me.alive && !me.down && m.phase === 'live' && me.meleeT <= 0 && (knifeT -= dt) <= 0) {
      knifeT = 0.1
      aimDir(me.yaw + dyaw, me.pitch + dpitch, d)
      const h = trace(m, me, me.x, me.y + PLAYER.eye, me.z, d, 2.2)
      if (h.who && h.t < 1.9) inp.melee = true
    }
    return inp
  }

  // ---- what happened this update, shown and heard

  const cls = p => p === me ? 'me' : !m.teams || p.team !== me.team ? 'them' : 'us'
  const name = p => p === me ? 'You' : p.name
  const panTo = (x, z) => { const dx = x - me.x, dz = z - me.z, dist = Math.hypot(dx, dz) || 1; return [dist, (dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw)) / dist * 0.8] }

  function events() {
    shotSounds = 0
    for (const e of m.events) {
      view.on(!save.opts.blood && e.type === 'shot' && (e.hit === 'p' || e.hit === 'z') ? { ...e, hit: 'none' } : e, m, me)
      const p = e.p != null ? m.players[e.p] : null
      switch (e.type) {
        case 'shot': if (e.first !== false) { if (p === me) { sound.shot(weapon(e.w), true); input.rumble(0.25, 20) } else if (shotSounds++ < 3) { const [dist, pan] = panTo(p.x, p.z); sound.shot(weapon(e.w), false, dist, pan) } } break
        case 'boom': { const [dist, pan] = panTo(e.x, e.z); sound.boom(dist, pan); if (dist < 12) input.rumble(0.8, 160); break }
        case 'hit': if (p === me) { hud.hit(e.head, e.kill); sound.hit(e.head, e.kill) } break
        case 'hurt': if (p === me) { const b = e.by >= 0 ? m.players[e.by] : null; hud.hurt(Math.atan2(-((b ? b.x : e.x) - me.x), -((b ? b.z : e.z) - me.z))); sound.hurt(); input.rumble(0.6, 90) } break
        case 'kill': {
          const by = e.by >= 0 ? m.players[e.by] : null
          hud.feed(by ? [name(by), cls(by)] : null, by ? (e.w === 'knife' ? 'knifed' : e.head ? 'headshot' : e.w === 'frag' ? 'grenade' : e.w === 'mortar' ? 'mortar' : weapon(e.w).name) : 'fell', [name(p), cls(p)])
          if (by === me) { hud.pop(e.head ? 'Headshot +125' : e.w === 'knife' ? 'Knife kill +100' : '+100', e.head ? 'gold' : ''); if (me.streak === 2) hud.pop('Double kill', 'gold'); if (me.streak >= 4 && me.streak !== 6) hud.pop(`${me.streak} in a row`, 'gold') }
          if (p === me) { adsOn = false; hud.press('aim', false) }
          if (by === me) say('first')
          if (p.name === 'Halloran' && cfg.story != null) say('boss')
          if (m.teams && cfg.story != null && m.limit) { if (m.score[me.team] >= m.limit / 2) say('half'); else if (m.score[1 - me.team] >= m.limit * 0.45 && m.score[1 - me.team] > m.score[me.team] + 2) say('behind') }
          break
        }
        case 'zdie': if (e.by === me.i) hud.pop(e.head ? 'Headshot' : '', 'gold'); { const [dist, pan] = panTo(e.x, e.z); sound.zhit(dist, pan) } break
        case 'streak': if (p === me) { hud.banner('Recon sweep', 'Enemies show on your map for 20 seconds', 'blue', 2.4); sound.streak() } break
        case 'reload': if (p === me) sound.reload(); break
        case 'loaded': case 'shell': if (p === me) sound.loaded(); break
        case 'dry': if (p === me) sound.dry(); break
        case 'swap': if (p === me) sound.swap(); break
        case 'melee': if (p === me) sound.knife(); break
        case 'stab': if (p === me) { sound.stab(); input.rumble(0.5, 50) } break
        case 'throw': if (p === me) sound.toss(); break
        case 'clink': { const [dist, pan] = panTo(e.x, e.z); sound.clink(dist, pan); break }
        case 'step': if (p === me) sound.step(e.run, true); else if (shotSounds < 3) { const [dist, pan] = panTo(p.x, p.z); if (dist < 14) sound.step(e.run, false, dist, pan) } break
        case 'jump': if (p === me) audio.play('jump', { volume: 0.25 }); break
        case 'land': if (p === me) audio.play('land', { volume: 0.4 }); break
        case 'go': hud.banner('Go!', '', '', 0.9); audio.play('go'); say('start'); break
        case 'strike': if (p === me) { hud.banner('Mortar strike', 'Five in a row: rounds are on the way', 'blue', 2.2); sound.streak(); say('strike'); save.stats.strikes = (save.stats.strikes || 0) + 1 } else if (m.teams && p.team !== me.team) hud.banner('Enemy mortars', 'Keep moving', 'red', 2) ; break
        case 'incoming': { const [dist, pan] = panTo(e.x, e.z); sound.whistle(dist, pan); view.incoming(e.x, e.y, e.z); break }
        case 'climb': if (p === me) audio.play('land', { volume: 0.3 }); break
        case 'flag': {
          const mine = e.team === me.team, who = p ? name(p) : ''
          if (e.what === 'take') say(mine ? 'lost' : 'take'); else if (e.what === 'cap' && !mine) say('cap')
          if (e.what === 'take') { hud.banner(mine ? 'They have your flag' : p === me ? 'You have their flag' : 'Your squad has their flag', mine ? 'Stop them' : 'Carry it home', mine ? 'red' : 'blue'); sound.flag(!mine) }
          else if (e.what === 'cap') { hud.banner(mine ? 'They scored' : 'Flag captured', `${TEAMS[me.team].name} ${m.score[me.team]} · ${m.score[1 - me.team]} ${TEAMS[1 - me.team].name}`, mine ? 'red' : 'blue'); audio.play(mine ? 'lose' : 'win', { volume: 0.6 }); if (p === me) hud.pop('Capture +300', 'gold') }
          else if (e.what === 'return' || e.what === 'back') { hud.feed(who ? [who, cls(p)] : null, mine ? 'sent your flag home' : 'sent their flag home', null); if (p === me) hud.pop('Flag returned +75', 'gold') }
          else hud.feed([who, cls(p)], 'dropped the flag', null)
          break
        }
        case 'wave': {
          hud.banner(`Wave ${e.n}`, m.z.goal ? `Hold until wave ${m.z.goal} is cleared` : e.n % 5 === 0 ? 'Something big is coming' : '', 'red', 2.6); sound.wave(); audio.intensity(Math.min(1, 0.4 + e.n * 0.05))
          if (cfg.story != null) say('w' + e.n); else if (DEADWAKE_RADIO[e.n]) hud.radio(CAST[DEADWAKE_RADIO[e.n][0]], DEADWAKE_RADIO[e.n][1])
          break
        }
        case 'cleared': hud.pop(`Wave ${e.n} cleared`, 'gold'); sound.cleared(); break
        case 'power': hud.banner(POWERUPS.find(x => x.id === e.kind).name, '', 'blue', 1.6); sound.power(); break
        case 'buy': if (p === me) { sound.buy(); hud.pop(e.kind === 'perk' ? PERKS.find(x => x.id === e.id).name : e.kind === 'bench' ? 'Overclocked' : e.kind === 'ammo' ? 'Ammo' : weapon(e.w).name, 'gold') } break
        case 'deny': if (p === me) audio.play('error'); break
        case 'down': if (p === me) hud.banner('You are down', 'Hold on for a squad mate', 'red'); else hud.feed([name(p), 'us'], 'is down', null); break
        case 'revive': hud.feed([name(m.players[e.by]), cls(m.players[e.by])], 'lifted', [name(p), cls(p)]); break
        case 'wind': if (p === me) hud.banner('Second Wind', 'Back on your feet, once', 'blue'); break
        case 'zswing': break
        case 'over': over(e.winner); break
      }
    }
    m.events.length = 0
  }

  // ---- the end of a match

  function over(winner) {
    state = 'over'; overT = 0
    const held = m.mode === 'zom' && winner === 0, zom = m.mode === 'zom' && !held, won = held || (!zom && (m.teams ? winner === me.team : winner === me.i)), draw = !zom && !held && winner === -1
    hud.banner(held ? 'Extraction' : zom ? 'Overrun' : draw ? 'Draw' : won ? 'Victory' : 'Defeat', held ? `You held for ${m.z.wave} waves` : zom ? `You reached wave ${m.z.wave}` : '', zom || !won ? 'red' : 'blue', 5)
    audio.play(won ? 'win' : 'lose'); sound.music(null)
  }

  function bank(quit) {
    const s = save.stats, zom = m.mode === 'zom', winner = m.winner, story = cfg.story != null ? MISSIONS[cfg.story] : null, won = !quit && (zom ? !!story && winner === 0 : m.teams ? winner === me.team : winner === me.i)
    const before = levelOf(save.xp).level
    const xp = Math.round((zom ? me.score * 0.3 + m.z.wave * 60 : me.score + (won ? 400 : quit ? 0 : 150)) * (0.75 + ctx.difficulty.reward * 0.25))
    save.xp += xp
    s.games++; s.kills += zom ? 0 : me.kills; s.deaths += me.deaths; s.heads += me.heads; s.knife += me.stats.knife; s.nade += me.stats.nade; s.caps += me.stats.caps; s.returns += me.stats.returns; s.zkills += me.stats.zkills
    s.bestStreak = Math.max(s.bestStreak, zom ? 0 : me.best); s.longest = Math.max(s.longest, me.stats.longest); if (!zom) s.bestKills = Math.max(s.bestKills, me.kills)
    if (zom) { s.bestWave = Math.max(s.bestWave, m.z.wave); s.waves += Math.max(0, m.z.wave - 1) }
    if (cfg.online) s.onlineGames++
    let st = 0
    if (won && !zom) { s.wins++; if (m.mode === 'ctf') s.ctfWins++; else s.dmWins++; if (ctx.difficulty.level >= 1) s.hardWins++; st = ctx.difficulty.level + 1 }
    if (zom) st = m.z.wave >= 15 ? 3 : m.z.wave >= 10 ? 2 : m.z.wave >= 5 ? 1 : 0
    const key = starKey(m.mode, m.map.id); if (!story && st > (save.stars[key] || 0)) save.stars[key] = st
    if (story && won) { save.story.done = Math.max(save.story.done, cfg.story + 1); save.story.stars[story.id] = Math.max(save.story.stars[story.id] || 0, ctx.difficulty.level + 1); s.missions = Object.keys(save.story.stars).length }
    const after = levelOf(save.xp).level
    ctx.save.commit()
    return { xp, won, stars: story ? 0 : save.stars[key] || 0, unlocks: WEAPONS.filter(w => w.level > before && w.level <= after).map(w => w.name) }
  }

  function results() {
    const zom = m.mode === 'zom', r = bank(false), winner = m.winner, draw = winner === -1 && !zom
    const rows = [...m.players].sort((a, b) => b.score - a.score).map(p => ({ name: name(p), k: p.kills, d: p.deaths, score: p.score, cls: cls(p) }))
    const again = cfg, mode = m.mode
    const si = cfg.story, ms = si != null ? MISSIONS[si] : null
    const title = ms ? (r.won ? 'Mission complete' : 'Mission failed') : zom ? `Overrun at wave ${m.z.wave}` : draw ? 'Draw' : r.won ? 'Victory' : 'Defeat'
    const sub = zom ? `${me.kills} of the dead put down, ${me.heads} by head shots. Your best is wave ${save.stats.bestWave}.` : m.teams ? `${TEAMS[me.team].name} ${m.score[me.team]}, ${TEAMS[1 - me.team].name} ${m.score[1 - me.team]}. You: ${me.kills} kills, ${me.deaths} deaths, best run ${me.best}.` : `You: ${me.kills} kills, ${me.deaths} deaths. ${winner === me.i ? 'Nobody did better.' : winner >= 0 ? name(m.players[winner]) + ' won.' : ''}`
    hud.show(false); ctx.setControls('menu'); state = 'menu'
    const online_ = cfg.online
    m = null; me = null
    sound.music('menu')
    screens.results({ title, sub, rows, zom, xp: r.xp, unlocks: r.unlocks, stars: r.stars, story: !!ms, note: ms ? (r.won ? ms.win : ms.lose) : '', next: ms && r.won && si + 1 < MISSIONS.length ? () => screens.brief(si + 1) : null, again: () => online_ ? online.again() : ms ? start(mission(si)) : start(config(mode, again.map)), setup: () => online_ ? online.again() : screens.setup(mode) })
  }

  const online = createOnline({
    ctx, screens, save, sound, hud, config, start, toMenu, zrules, preview: (map, mode) => { const key = map + ':' + (mode === 'zom' ? 'z' : 'd'); if (shown !== key) { shown = key; view.setMap(mapById(map), mode === 'zom' ? 'zom' : 'tdm') } },
    match: () => m, me: () => me, waiting(text) { if (wait) { wait.remove(); wait = null } if (text) { wait = el('div.bw-wait', text); root.append(wait) } },
    finish: winner => { if (m && m.phase !== 'over') { m.phase = 'over'; m.winner = winner; m.over = 0; over(winner) } },
  })

  let useNow = null
  screens.title()
  if (online.invited()) online.home()

  return {
    gate: { phase: () => state === 'play' ? 'play' : state === 'over' ? 'over' : 'menu' },
    update(dt) {
      menuT += dt
      if (!m) return
      if (input.device !== lastDevice) { lastDevice = input.device; hud.setAuto(save.opts.auto) }
      for (const p of m.players) { p.px = p.x; p.py = p.y; p.pz = p.z }
      for (const q of m.zombies) { q.px = q.x; q.py = q.y; q.pz = q.z }
      const inputs = []
      if (state === 'play' && m.phase !== 'over') inputs[me.i] = readInput(dt); else inputs[me.i] = Object.assign(myIn, noInput())
      if (!online.step(m, me, inputs)) step(m, inputs)
      // countdown
      if (m.phase === 'warm') { const n = Math.ceil(m.warm); if (n !== warmN && n > 0) { warmN = n; hud.banner(String(n), m.mode === 'zom' ? 'Deadwake' : MODES[m.mode].name, '', 0.8); audio.play('countdown') } }
      useNow = m.z ? useTarget(m, me) : null
      if (m.z && (groanT -= dt) <= 0) { groanT = 0.7 + Math.random() * 1.6; const live = m.zombies.filter(q => q.alive); if (live.length) { const q = live[Math.floor(Math.random() * live.length)], [dist, pan] = panTo(q.x, q.z); sound.groan(dist, pan) } }
      events()
      if (!m) return
      hud.update({ m, me, dt, view: ctx.view, use: useNow, device: input.device, useKey: input.hint('use'), project: (x, y, z) => view.project(x, y, z, d) })
      if (state === 'over' && (overT += dt) > 3.4) { if (online.active()) online.results(results); else results() }
    },
    render(alpha, frameDt) { view.render({ m, me, alpha, dt: frameDt, orbit: menuT, look }) },
    resize(v) { view.resize(v); hud.layout() },
    setQuality(q) { view.setQuality(q) },
    pause() { fingers.clear(); online.hold(true) },
    resume() { lastDevice = ''; online.hold(false) },
    pauseItems() {
      const o = save.opts, flip = (key, name) => ({ label: `${name}: ${o[key] ? 'on' : 'off'} (tap to turn ${o[key] ? 'off' : 'on'})`, run() { o[key] = !o[key]; ctx.save.commit(); hud.setAuto(o.auto); ctx.toast(`${name} ${o[key] ? 'on' : 'off'}`) } })
      const more = [flip('auto', 'Auto shoot'), flip('assist', 'Aim help')]
      return m ? [...more, { label: m.mode === 'zom' ? 'End the run and bank it' : 'Leave the match', run() { if (online.active()) online.leave(); else if (m.mode === 'zom') { m.winner = -1; m.phase = 'over'; results() } else { bank(true); toMenu() } } }] : more
    },
    /** For the tests: the match, the player and the picture. */
    peek() { return { m, me, view, hud, state, config, start, save, online } },
    destroy() { online.leave(true); sound.music(null); view.destroy() },
  }
}

export default {
  id: 'brasswake',
  saveVersion: 1,
  newSave,
  describe: d => { const l = levelOf(d.xp || 0); return `Rank ${l.level}, ${(d.stats && d.stats.kills) || 0} kills, wave ${(d.stats && d.stats.bestWave) || 0}` },
  controls,
  create,
}
