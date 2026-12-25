// Online play for two: a friend on another device, joined by trading two links (src/core/link.js). No server.
//
// How the match stays in step. The host's device is the referee: it runs the computer soldiers, the dead, health, flags,
// score and pay, and fifteen times a second it sends where everything is. Each player's own soldier is moved and fired on
// that player's own device, so walking, aiming and shooting answer at once however slow the line is. When the friend's
// shot lands, the friend's device tells the host what it hit and the host takes the health away. Grenades and rockets are
// flown by the host.
import { MODES, WEAPONS, weapon, isPrimary, MATE_SKILL, PERKS, POWERUPS, ZTYPES } from './data.js'
import { step, buy, rearm, applyBuy, resupply, claimHit, remoteLaunch } from './sim.js'
import { maps, mapById } from './maps.js'
import { el, button } from './dom.js'
import { Link, linkWorks, inviteUrl, replyUrl, takeInvite, hasInvite, waitForReply, share, copyText } from '../../core/link.js'

const ID = 'brasswake'
const PROTO = 1 // both devices must speak the same one
const SNAP_EVERY = 4 // updates between pictures of the match: fifteen a second
const POSE_EVERY = 2
const STALL_MS = 1500
const MODE_IDS = ['tdm', 'ctf', 'zom', 'ffa']
const ZT = Object.keys(ZTYPES), SHELLS = ['frag', 'shell', 'rocket'], FLAG = ['home', 'held', 'dropped']
// What the friend's device needs to hear even on a bad line; the rest (tracers, footsteps) may be lost.
const SURE = new Set(['strike', 'kill', 'flag', 'wave', 'cleared', 'power', 'buy', 'deny', 'down', 'revive', 'wind', 'streak', 'over', 'go', 'zdie'])
const LOCAL = new Set(['claim', 'askbuy'])
const STATS = ['caps', 'returns', 'longest', 'zkills', 'knife', 'nade']

const num = (v, lo, hi, d = 0) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000
const turn = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k }
const gunId = (id, main) => { const w = WEAPONS.find(w => w.id === id); return w && isPrimary(w) === main ? w.id : main ? 'kestrel' : 'sparrow' }

// ---- the picture of the match that the host sends

const bitsOf = p => (p.alive ? 1 : 0) | (p.down ? 2 : 0) | (p.ground ? 4 : 0) | (p.sprinting ? 8 : 0) | (p.out ? 16 : 0)
const perkBits = p => PERKS.reduce((b, k, n) => b | (p.perks[k.id] ? 1 << n : 0), 0)
function packPlayer(p) {
  return [r2(p.x), r2(p.y), r2(p.z), r3(p.yaw), r3(p.pitch), r2(p.vx), r2(p.vz), Math.round(p.hp), p.maxHp, bitsOf(p), r2(Math.max(0, p.respawn)), p.kills, p.deaths, p.score, p.streak, p.best, p.heads, p.flag,
    Math.max(0, WEAPONS.findIndex(w => w.id === p.guns[p.cur].id)), r2(p.ads), p.pay, perkBits(p), r2(Math.max(0, p.recon)), p.spawns || 0, r2(p.bleed), r2(p.revive), ...STATS.map(k => p.stats[k]), r2(Math.max(0, p.prot))]
}
export function packSnap(m, tick) {
  const s = { t: 's', k: tick, ph: m.phase, w: r2(Math.max(0, m.warm)), T: r2(m.t), sc: m.score, P: m.players.map(packPlayer),
    S: m.shells.map(s => [s.id, SHELLS.indexOf(s.kind), r2(s.x), r2(s.y), r2(s.z), r2(s.vx), r2(s.vy), r2(s.vz), s.g]) }
  if (m.flags.length) s.F = m.flags.map(f => [FLAG.indexOf(f.state), r2(f.x), r2(f.y), r2(f.z), f.carrier])
  if (m.z) {
    s.z = [m.z.wave, m.z.left, r2(m.z.between), r2(Math.max(0, m.z.lethal)), r2(Math.max(0, m.z.double)), m.z.kills]
    s.Z = m.zombies.map(q => [q.id, ZT.indexOf(q.type), r2(q.x), r2(q.y), r2(q.z), r2(q.yaw), (q.alive ? 1 : 0) | (q.moving ? 2 : 0), r2(Math.max(0, q.rise)), r2(q.swing), r2(q.flinch), r2(q.dead), r2(q.vx || 0), r2(q.vz || 0)])
    s.D = m.drops.map(d => [d.id, POWERUPS.findIndex(p => p.id === d.kind), r2(d.x), r2(d.y), r2(d.z), r2(d.t)])
  }
  return s
}

const okNums = (a, n) => Array.isArray(a) && a.length >= n && a.every(Number.isFinite)
/** Friend's device: lays the host's picture over our match. `me` keeps its own place, aim and guns. */
export function applySnap(m, me, s) {
  if (!s || !Array.isArray(s.P) || s.P.length !== m.players.length || !s.P.every(a => okNums(a, 33))) return false
  if (m.phase !== 'over' && (s.ph === 'warm' || s.ph === 'live')) m.phase = s.ph // the end comes as its own message
  m.warm = num(s.w, 0, 10); m.t = num(s.T, 0, 1e5)
  if (okNums(s.sc, 2)) { m.score[0] = s.sc[0]; m.score[1] = s.sc[1] }
  s.P.forEach((a, i) => {
    const p = m.players[i], b = a[9], mine = p === me
    const was = p.alive
    p.hp = a[7]; p.maxHp = a[8]; p.alive = !!(b & 1); p.down = !!(b & 2); p.out = !!(b & 16); p.respawn = a[10]
    p.kills = a[11]; p.deaths = a[12]; p.score = a[13]; p.streak = a[14]; p.best = a[15]; p.heads = a[16]; p.flag = num(a[17], -1, 1, -1)
    p.pay = a[20]; PERKS.forEach((k, n) => { p.perks[k.id] = !!(a[21] & (1 << n)) }); p.recon = a[22]; p.bleed = a[24]; p.revive = a[25]
    STATS.forEach((k, n) => { p.stats[k] = a[26 + n] }); p.prot = a[32]
    if (mine) {
      if (a[23] !== p.spawns) { // the host put us on our feet somewhere new
        const first = p.spawns == null
        p.spawns = a[23]; Object.assign(p, { x: a[0], y: a[1], z: a[2], yaw: a[3], pitch: 0, vx: 0, vy: 0, vz: 0, ground: true }); rearm(m, p, first)
      }
      if (was && !p.alive) { p.ads = 0; p.reloadT = 0 }
      return
    }
    p.tx = a[0]; p.ty = a[1]; p.tz = a[2]; p.tyaw = a[3]; p.tpitch = a[4]; p.vx = a[5]; p.vz = a[6]; p.ground = !!(b & 4); p.sprinting = !!(b & 8); p.ads = a[19]
    const w = WEAPONS[a[18]] || WEAPONS[0]
    if (!p.guns.length || p.guns[0].id !== w.id) { p.guns = [{ id: w.id, ammo: 1, reserve: 1, oc: false }]; p.cur = 0 }
    if (!was || p.spawns !== a[23] || Math.hypot(p.x - a[0], p.z - a[2]) > 6) { p.x = a[0]; p.y = a[1]; p.z = a[2]; p.yaw = a[3]; p.pitch = a[4] } // no sliding across the map
    p.spawns = a[23]
  })
  if (Array.isArray(s.S)) m.shells = s.S.filter(a => okNums(a, 9)).slice(0, 24).map(a => ({ id: a[0], kind: SHELLS[a[1]] || 'frag', x: a[2], y: a[3], z: a[4], vx: a[5], vy: a[6], vz: a[7], g: a[8] }))
  if (Array.isArray(s.F) && s.F.length === m.flags.length) s.F.forEach((a, i) => { if (okNums(a, 5)) Object.assign(m.flags[i], { state: FLAG[a[0]] || 'home', x: a[1], y: a[2], z: a[3], carrier: m.players[a[4]] ? a[4] : -1 }) })
  if (m.z && okNums(s.z, 6)) {
    Object.assign(m.z, { wave: s.z[0], left: s.z[1], between: s.z[2], lethal: s.z[3], double: s.z[4], kills: s.z[5] })
    if (Array.isArray(s.Z)) {
      const old = new Map(m.zombies.map(q => [q.id, q]))
      m.zombies = s.Z.filter(a => okNums(a, 13) && ZT[a[1]]).slice(0, 80).map(a => {
        let q = old.get(a[0])
        if (!q) q = { id: a[0], type: ZT[a[1]], scale: ZTYPES[ZT[a[1]]].scale, x: a[2], y: a[3], z: a[4], yaw: a[5], phase: (a[0] * 1.7) % 6, vx: 0, vz: 0 }
        Object.assign(q, { tx: a[2], ty: a[3], tz: a[4], tyaw: a[5], alive: !!(a[6] & 1), moving: !!(a[6] & 2), rise: a[7], swing: a[8], flinch: a[9], dead: a[10], vx: a[11], vz: a[12] })
        return q
      })
    }
    if (Array.isArray(s.D)) m.drops = s.D.filter(a => okNums(a, 6) && POWERUPS[a[1]]).slice(0, 8).map(a => ({ id: a[0], kind: POWERUPS[a[1]].id, x: a[2], y: a[3], z: a[4], t: a[5] }))
  }
  return true
}
/** Everyone the other device moves glides towards where it last said they were, carried on by their speed. */
function glide(m, me, dt) {
  for (const p of m.players) {
    if (p === me || p.tx == null || (m.client ? false : p.ctrl !== 'remote')) continue
    p.tx += p.vx * dt; p.tz += p.vz * dt
    p.x += (p.tx - p.x) * 0.3; p.y += (p.ty - p.y) * 0.4; p.z += (p.tz - p.z) * 0.3
    p.yaw = turn(p.yaw, p.tyaw, 0.35); p.pitch += (p.tpitch - p.pitch) * 0.35
    const sp = Math.hypot(p.vx, p.vz); if (p.ground && sp > 1) p.stride += sp * dt * 0.55
  }
  if (m.client) for (const q of m.zombies) {
    if (q.tx == null) continue
    if (q.alive) { q.tx += q.vx * dt; q.tz += q.vz * dt; if (q.moving) q.phase += dt }
    else q.dead += dt
    q.x += (q.tx - q.x) * 0.3; q.y += (q.ty - q.y) * 0.4; q.z += (q.tz - q.z) * 0.3; q.yaw = turn(q.yaw, q.tyaw, 0.3)
    if (q.rise > 0) q.rise = Math.max(0, q.rise - dt)
  }
}

/** app: { ctx, screens, save, config(mode, map), start(cfg), preview(map, mode), toMenu(), match(), me(), waiting(text), finish(winner) } */
export function createOnline(app) {
  const { ctx, screens, save } = app
  let link = null, stopWaiting = null, isHost = false, live = false
  let lobby = null // { mode, sides, map, theirs: { primary, secondary }, version }
  let rtt = 0, pingTimer = null
  let fight = null

  const send = (data, fast) => !!link && link.send(data, fast)
  const note = (text, cls) => screens.note(text, cls)
  const row = (...kids) => el('div.bw-row', ...kids)
  const say = (title, back, right, ...kids) => screens.custom(title, { back, clear: true, right }, ...kids)

  function drop() {
    if (stopWaiting) { stopWaiting(); stopWaiting = null }
    clearInterval(pingTimer); pingTimer = null
    if (link) { const l = link; link = null; l.send({ t: 'bye' }); setTimeout(() => l.end(), 60) }
    live = false; lobby = null; fight = null; app.waiting('')
  }
  function lost(why) {
    const inFight = !!fight && !!app.match()
    drop()
    if (inFight) app.toMenu()
    say('Link lost', home, [screens.go('Play online again', home)], note(why), row(screens.btn('Menu', '', () => screens.title())))
  }

  // ---- joining

  function home() {
    if (live && lobby) return showLobby()
    const invite = takeInvite(ID)
    if (invite) return join(invite)
    drop()
    if (!linkWorks()) return say('Online with a friend', () => screens.title(), [], note('This browser cannot make direct connections, so online play will not work in it.'))
    say('Online with a friend', () => screens.title(), [],
      note('Fight beside a friend, or against them, on two devices. One of you hosts and sends a link. The other taps it and sends a link back. No account and no server: the two devices talk to each other directly.'),
      el('div.bw-menu', screens.btn('Host a match', 'Make an invite link to send', host), screens.btn('Join a match', 'You were sent an invite', () => joinAsk())))
  }

  function connect() {
    isHost = false
    link = new Link({
      open() {
        if (stopWaiting) { stopWaiting(); stopWaiting = null }
        live = true; ctx.audio.play('confirm')
        const last = save.online || {}
        lobby = { mode: MODE_IDS.includes(last.mode) ? last.mode : 'tdm', sides: last.sides === 'against' ? 'against' : 'with', map: mapById(last.map).id, theirs: null, version: null }
        send({ t: 'hi', v: PROTO, primary: save.primary, secondary: save.secondary })
        if (isHost) sendSettings()
        pingTimer = setInterval(() => send({ t: 'ping', at: performance.now() }), 1000)
        showLobby()
      },
      close: lost,
      message: hear,
    })
    return link
  }

  const field = (hint, label) => { const f = el('input.bw-code'); f.type = 'text'; f.placeholder = hint; f.autocapitalize = 'off'; f.autocomplete = 'off'; f.spellcheck = false; f.setAttribute('aria-label', label); return f }

  async function host() {
    drop(); say('Host a match', home, [], note('Making your invite. This takes a few seconds.'))
    let code
    try { connect(); isHost = true; code = await link.invite() } catch (e) { drop(); return say('Host a match', home, [screens.go('Try again', host)], note(String(e.message || e))) }
    if (!link) return
    const url = inviteUrl(ID, code), err = note('', 'bw-err'), status = note('Waiting for their reply…')
    err.hidden = true
    const f = field('or paste their reply here', 'Reply code')
    const take = async text => { try { await link.accept(codeOf(text)); err.hidden = true; status.textContent = 'Reply accepted. Connecting…' } catch (e) { err.textContent = String(e.message || e); err.hidden = false } }
    stopWaiting = waitForReply(take)
    say('Host a match', home, [screens.go('Share invite link', () => give(url, 'Join me in Brasswake'))],
      note('1. Send this invite link to your friend.'),
      row(screens.btn('Copy link', '', () => copy(url)), screens.btn('New invite', '', host)),
      note('2. They send a link back. Tap it, then come back to this tab: the match connects by itself. Do it within a minute or two, or make a new invite.'),
      row(f, screens.btn('Connect', '', () => take(f.value))),
      status, err)
  }

  function joinAsk(problem) {
    drop()
    const f = field('paste the invite link or code', 'Invite code')
    say('Join a match', home, [screens.go('Join', () => f.value.trim() ? join(codeOf(f.value)) : f.focus())],
      note('Tapping your friend\'s invite link brings you straight in. If it did not, paste the link or code here.'), problem ? note(problem, 'bw-err') : null,
      row(f))
  }

  async function join(invite) {
    drop(); say('Join a match', home, [], note('Making your reply. This takes a few seconds.'))
    let code
    try { connect(); code = await link.join(invite) } catch (e) { drop(); return joinAsk(String(e.message || '') || 'That invite did not work. Ask for a new one.') }
    if (!link) return
    const url = replyUrl(code)
    say('Join a match', home, [screens.go('Share reply link', () => give(url, 'My reply for Brasswake'))],
      note('Last step. Send this reply link back to your friend, then stay on this screen. You are in as soon as they tap it.'),
      row(screens.btn('Copy link', '', () => copy(url))),
      note('Waiting for your friend…'))
  }

  const codeOf = text => { const t = String(text).trim(), m = /#(?:reply|join)=(?:[a-z0-9-]+\.)?([\w-]+)/.exec(t); return m ? m[1] : t }
  async function give(url, text) { const r = await share(url, text); if (r === 'copied') ctx.toast('Link copied. Paste it into a message to your friend.'); else if (r === 'failed') ctx.toast('Could not share here. Use Copy link.') }
  async function copy(url) { ctx.toast(await copyText(url) ? 'Link copied' : 'Could not copy here. Use Share.') }

  // ---- the lobby

  const sendSettings = () => send({ t: 'set', mode: lobby.mode, sides: lobby.sides, map: lobby.map })
  const modeName = id => id === 'tdm' ? 'Team Deathmatch' : MODES[id].name
  const sided = mode => mode === 'tdm' || mode === 'ctf'

  function showLobby() {
    if (!lobby) return
    const old = lobby.version != null && lobby.version !== PROTO
    const set = (k, v) => { lobby[k] = v; save.online = { mode: lobby.mode, sides: lobby.sides, map: lobby.map }; ctx.save.commit(); sendSettings(); showLobby() }
    const pick = (label, values, cur, f, name) => row(el('span', label), ...values.map(v => screens.btn(name(v), '', () => f(v), v === cur)))
    const start = isHost ? screens.go('Start match', begin) : null
    if (start) start.disabled = !lobby.theirs || old
    const map = mapById(lobby.map)
    const what = `${modeName(lobby.mode)} on ${map.name}${sided(lobby.mode) ? lobby.sides === 'with' ? ', the two of you on one squad against the computer' : ', each of you leading a squad' : lobby.mode === 'zom' ? ', the two of you against the dead' : ', every soldier alone'}.`
    say('Online lobby', leaveLobby, start ? [start] : [],
      note(lobby.theirs ? `Connected to your friend${rtt ? `, round trip ${rtt} ms` : ''}. They carry the ${weapon(lobby.theirs.primary).name}; you carry the ${weapon(save.primary).name}.` : 'Connected. Waiting for your friend\'s loadout…', 'bw-ping'),
      old ? note('One of you has an older copy of the game. Both of you: reload Arcadia, then join again.', 'bw-err') : null,
      isHost ? pick('Mode', MODE_IDS, lobby.mode, v => set('mode', v), modeName) : null,
      isHost && sided(lobby.mode) ? pick('Sides', ['with', 'against'], lobby.sides, v => set('sides', v), v => v === 'with' ? 'Same squad' : 'Against each other') : null,
      isHost ? pick('Map', maps().map(m => m.id), lobby.map, v => set('map', v), v => mapById(v).name) : null,
      note(isHost ? what + ' Squad sizes and difficulty are yours, from the main menu.' : what + ' Your friend, the host, picks these and starts the match.'))
    app.preview(lobby.map, lobby.mode)
  }

  function begin() {
    if (!isHost || !lobby || !lobby.theirs) return
    const base = app.config(lobby.mode, lobby.map), against = sided(lobby.mode) && lobby.sides === 'against'
    const you = { ...base.players[0], name: 'Host' }, bots = base.players.slice(1)
    const friend = { name: 'Friend', team: lobby.mode === 'ffa' || against ? 1 : 0, human: true, primary: lobby.theirs.primary, secondary: lobby.theirs.secondary }
    // the friend takes the place of a computer soldier on their side, so that the squads stay the same size
    const k = bots.findIndex(b => b.team === friend.team)
    if (k >= 0) bots.splice(k, 1)
    if (against) for (const b of bots) { b.rival = false; b.skill = MATE_SKILL } // fair to both: every computer soldier is the same
    const cfg = { mode: lobby.mode, map: lobby.map, seed: base.seed, players: [you, friend, ...bots] }
    send({ t: 'start', cfg })
    launch(cfg)
  }

  function launch(cfg) {
    fight = { tick: 0, heard: 0, frozen: false, heldByPeer: false, snap: null, inbox: [], shots: [], done: false, poseAt: 0 }
    const players = cfg.players.map((p, i) => ({ ...p, ctrl: i < 2 ? (i === (isHost ? 0 : 1) ? 'local' : 'remote') : 'bot' }))
    app.start({ mode: cfg.mode, map: cfg.map, seed: cfg.seed, players, online: true, client: !isHost, me: isHost ? 0 : 1 })
    const m = app.match()
    if (!isHost) for (const p of m.players) { p.spawns = null; p.tx = p.x; p.ty = p.y; p.tz = p.z; p.tyaw = p.yaw; p.tpitch = 0 }
    else { const p = m.players[1]; p.tx = p.x; p.ty = p.y; p.tz = p.z; p.tyaw = p.yaw; p.tpitch = 0; p.name = 'Friend' }
    m.players[isHost ? 1 : 0].name = 'Friend'
  }

  function leaveLobby() { drop(); screens.title() }

  // ---- messages from the other device

  function goodCfg(c) {
    if (!c || !MODE_IDS.includes(c.mode) || mapById(c.map).id !== c.map || !Number.isFinite(c.seed) || !Array.isArray(c.players) || c.players.length < 2 || c.players.length > 14) return null
    const players = c.players.map((p, i) => {
      if (!p || (p.team !== 0 && p.team !== 1)) return null
      const sk = p.skill && typeof p.skill === 'object' ? Object.fromEntries(Object.keys(MATE_SKILL).map(k => [k, num(p.skill[k], 0, 200, MATE_SKILL[k])])) : null
      return { name: String(p.name || 'Soldier').slice(0, 16), team: p.team, human: i < 2, rival: !!p.rival, skill: i < 2 ? null : sk || MATE_SKILL, primary: gunId(p.primary, true), secondary: weapon(p.secondary).id }
    })
    return players.includes(null) ? null : { mode: c.mode, map: c.map, seed: c.seed >>> 0, players }
  }

  function hear(d, fast) {
    if (!d || typeof d !== 'object' || typeof d.t !== 'string') return
    if (fast) return hearFast(d)
    const m = app.match(), f = fight
    switch (d.t) {
      case 'hi': if (lobby) { lobby.version = d.v; lobby.theirs = { primary: gunId(d.primary, true), secondary: weapon(d.secondary).id }; if (!fight) showLobby() } break
      case 'set': if (lobby && !isHost && MODE_IDS.includes(d.mode) && mapById(d.map).id === d.map) { Object.assign(lobby, { mode: d.mode, sides: d.sides === 'against' ? 'against' : 'with', map: d.map }); if (!fight) showLobby() } break
      case 'start': { const c = !isHost && lobby && !fight ? goodCfg(d.cfg) : null; if (c) launch(c); break }
      case 'ev': if (f && !isHost && Array.isArray(d.l)) for (const e of d.l.slice(0, 60)) if (e && typeof e.type === 'string' && !LOCAL.has(e.type)) f.inbox.push(e); break
      case 'c': if (f && isHost && m && Array.isArray(d.l)) for (const c of d.l.slice(0, 24)) if (Array.isArray(c)) claimHit(m, m.players[1], { kind: c[0], id: c[1], dmg: c[2], head: c[3], w: c[4] }); break
      case 'l': if (f && isHost && m) remoteLaunch(m, m.players[1], d.k === 'frag' ? 'frag' : 'gun'); break
      case 'use': if (f && isHost && m && m.z && m.phase === 'live') { const p = m.players[1]; if (p.alive && !p.down) buy(m, p) } break
      case 'hold': if (f) f.heldByPeer = !!d.on; break
      case 'left': if (f && m) { fight = null; app.waiting(''); app.finish(-1); ctx.toast('Your friend left the match.') } break
      case 'ping': if (Number.isFinite(d.at)) send({ t: 'pong', at: d.at }); break
      case 'pong': if (Number.isFinite(d.at)) { rtt = Math.max(1, Math.round(performance.now() - d.at)) } break
      case 'bye': lost('Your friend left.'); break
    }
  }

  function hearFast(d) {
    const f = fight, m = app.match()
    if (!f || !m) return
    f.heard = performance.now()
    if (d.t === 's' && !isHost) { if (Number.isInteger(d.k) && (!f.snap || d.k > f.snap.k) && d.k > f.tick - 100000) f.snap = d }
    else if (d.t === 'ev' && !isHost && Array.isArray(d.l)) { for (const e of d.l.slice(0, 40)) if (e && typeof e.type === 'string' && !LOCAL.has(e.type) && !SURE.has(e.type) && f.inbox.length < 200) f.inbox.push(e) }
    else if (d.t === 'p' && isHost && okNums(d.a, 10) && Number.isInteger(d.n) && d.n > f.poseAt) {
      f.poseAt = d.n
      const p = m.players[1], a = d.a
      if (a[9] !== p.spawns || !p.alive) return // still on its way to where we put them
      p.tx = num(a[0], -m.map.hx, m.map.hx); p.ty = num(a[1], 0, 20); p.tz = num(a[2], -m.map.hz, m.map.hz); p.tyaw = num(a[3], -4, 4); p.tpitch = num(a[4], -1.5, 1.5)
      p.vx = num(a[5], -12, 12); p.vz = num(a[6], -12, 12); p.ads = num(a[8], 0, 1)
      p.ground = !!(a[7] & 4); p.sprinting = !!(a[7] & 8)
      if (Array.isArray(d.g)) { // what they carry, so that the shop knows what to offer
        const guns = d.g.slice(0, 2).filter(g => Array.isArray(g) && WEAPONS.some(w => w.id === g[0])).map(g => ({ id: g[0], ammo: num(g[1], 0, 999), reserve: num(g[2], 0, 9999), oc: !!g[3] }))
        if (guns.length) { p.guns = guns; p.cur = num(d.c | 0, 0, guns.length - 1) }
      }
      if (Array.isArray(d.s)) for (const s of d.s.slice(0, 16)) if (okNums(s, 8) && WEAPONS[s[0]]) m.events.push({ type: 'shot', p: 1, w: WEAPONS[s[0]].id, x: s[1], y: s[2], z: s[3], hit: ['none', 'p', 'z', 'w'][s[4]] || 'w', head: !!s[5], ax: s[6] | 0, sign: s[7] < 0 ? -1 : 1, first: s[8] !== 0, far: true })
    }
  }

  // ---- the match

  /** One update of an online match. Returns false when the match is not an online one. */
  function stepFight(m, me, inputs) {
    const f = fight, now = performance.now()
    if (!f || !link || !m) return false
    if (!f.heard) f.heard = now
    if (isHost) {
      glide(m, me, 1 / 60)
      step(m, inputs); f.tick++
      // the friend's own shots came from their device: they are for our eyes only
      const out = m.events.filter(e => !(e.p === 1 && e.type === 'shot') && !LOCAL.has(e.type))
      if (out.length) {
        const sure = out.filter(e => SURE.has(e.type) || (e.p === 1 && (e.type === 'hit' || e.type === 'hurt'))), rest = out.filter(e => !sure.includes(e) && e.type !== 'step' && e.type !== 'zrise' && e.type !== 'zswing')
        if (sure.length) send({ t: 'ev', l: sure })
        if (rest.length) send({ t: 'ev', l: rest.slice(0, 40).map(slim) }, true)
      }
      if (f.tick % SNAP_EVERY === 0 || m.phase === 'over') send(packSnap(m, f.tick), true)
      return true
    }
    // the friend's device
    if (f.snap) { const s = f.snap; f.snap = null; if (applySnap(m, me, s)) f.base = s.k }
    const stalled = !f.done && (now - f.heard > STALL_MS || f.heldByPeer)
    if (stalled !== f.frozen) { f.frozen = stalled; app.waiting(stalled ? (f.heldByPeer ? 'Your friend paused' : 'Waiting for your friend…') : '') }
    glide(m, me, 1 / 60)
    if (!stalled) step(m, inputs)
    f.tick++
    const claims = []
    for (const e of m.events) {
      if (e.type === 'claim') claims.push([e.kind, e.id, r2(e.dmg), e.head ? 1 : 0, e.w])
      else if (e.type === 'askbuy') send({ t: 'use' })
      else if (e.type === 'throw') send({ t: 'l', k: 'frag' })
      else if (e.type === 'shot' && e.launch) send({ t: 'l', k: 'gun' })
      else if (e.type === 'shot' && f.shots.length < 16) f.shots.push([WEAPONS.findIndex(w => w.id === e.w), r2(e.x), r2(e.y), r2(e.z), ['none', 'p', 'z', 'w'].indexOf(e.hit), e.head ? 1 : 0, e.ax | 0, e.sign, e.first === false ? 0 : 1])
    }
    if (claims.length) send({ t: 'c', l: claims })
    for (const e of f.inbox) {
      if (e.p != null && !m.players[e.p]) continue
      if (e.by != null && e.by >= 0 && !m.players[e.by]) continue
      if (e.type === 'buy' && e.p === me.i) applyBuy(me, e)
      if (e.type === 'power' && e.kind === 'ammo') resupply(me)
      if (e.type === 'power' && !POWERUPS.some(p => p.id === e.kind)) continue
      if (e.type === 'buy' && e.kind === 'perk' && !PERKS.some(p => p.id === e.id)) continue
      if (e.type === 'over') { f.done = true; m.phase = 'over'; m.winner = num(e.winner, -1, 20, -1); m.over = 0; app.waiting('') }
      m.events.push(e)
    }
    f.inbox.length = 0
    if (f.tick % POSE_EVERY === 0 && me.alive) {
      send({ t: 'p', n: f.tick, a: [r2(me.x), r2(me.y), r2(me.z), r3(me.yaw), r3(me.pitch), r2(me.vx), r2(me.vz), bitsOf(me), r2(me.ads), me.spawns || 0], g: me.guns.map(g => [g.id, g.ammo, g.reserve, g.oc ? 1 : 0]), c: me.cur, s: f.shots }, true)
      f.shots = []
    }
    return true
  }
  /** Events for the lossy lane, with nothing in them that the far side will not use. */
  const slim = e => { const o = {}; for (const k in e) { const v = e[k]; o[k] = typeof v === 'number' ? r2(v) : v } return o }

  return {
    home,
    invited: () => hasInvite(ID),
    active: () => !!fight,
    step: stepFight,
    hold(on) { if (fight) send({ t: 'hold', on: !!on }) },
    /** Leaving a match from the pause screen, or the game closing (quiet). */
    leave(quiet) {
      const m = app.match(), inFight = !!fight && !!m
      if (quiet) return drop()
      if (inFight) { send({ t: 'left' }); fight = null; app.waiting(''); app.toMenu() }
      if (live && lobby) showLobby(); else home()
    },
    /** After the results: back to the lobby while the link holds. */
    again() { fight = null; if (live && lobby) showLobby(); else home() },
    results(show) { fight = null; app.waiting(''); show() },
    get link() { return link }, get fight() { return fight }, get rtt() { return rtt }, get isHost() { return isHost },
  }
}
