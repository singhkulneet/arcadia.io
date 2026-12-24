// Online play for two: a friend on another device, joined by trading two links (src/core/link.js). No server.
//
// How the fight stays in step. The host's device is the referee: it runs the real match and, ten times a second, sends the
// whole of it to the friend. The friend's device does not wait for that. It plays its own presses at once on its own copy,
// and each time the referee's match arrives it takes that as the truth and plays again, on top, the presses the referee has
// not heard of yet. So your own fighter always answers instantly, and the two devices can never drift apart for long, even
// though an iPhone and an Android phone do not agree on the last digit of a sine.
import { FIGHTERS, STAGES, CLASSES, fighterById, stageById } from './data.js'
import { step, noInput, packMatch, unpackMatch } from './sim.js'
import { el } from './hud.js'
import { Link, linkWorks, inviteUrl, replyUrl, takeInvite, hasInvite, waitForReply, share, copyText } from '../../core/link.js'

const ID = 'ruckus-isles'
const PROTO = 1 // both devices must speak the same one
const SNAP_EVERY = 6 // updates between full copies of the match: ten a second
const STALL_MS = 1500
const BUTTONS = ['attack', 'special', 'jump', 'shield']

// One input as three small numbers.
const enc = i => [Math.round(i.x * 100), Math.round(i.y * 100), BUTTONS.reduce((b, k, n) => b | (i[k] ? 1 << n : 0) | (i[k + 'P'] ? 16 << n : 0), i.smash ? 256 : 0)]
function dec(a) {
  const i = noInput()
  if (!Array.isArray(a) || !a.every(Number.isFinite)) return i
  i.x = Math.max(-1, Math.min(1, a[0] / 100)); i.y = Math.max(-1, Math.min(1, a[1] / 100))
  BUTTONS.forEach((k, n) => { i[k] = !!(a[2] & (1 << n)); i[k + 'P'] = !!(a[2] & (16 << n)) })
  i.smash = !!(a[2] & 256)
  return i
}
/** The same input a moment later: still held, but nothing freshly pressed. */
const held = i => ({ ...i, attackP: false, specialP: false, jumpP: false, shieldP: false })
const merge = (a, b) => ({ ...b, attackP: a.attackP || b.attackP, specialP: a.specialP || b.specialP, jumpP: a.jumpP || b.jumpP, shieldP: a.shieldP || b.shieldP })
/** Numbers to three places: a third off the size, and the friend's copy is replaced again a moment later anyway. */
const shrink = text => text.replace(/(\d\.\d{3})\d+/g, '$1')

/** Lays the referee's match over ours, keeping our own objects so the picture does not have to be rebuilt. */
export function adopt(m, s) {
  const lay = (o, n) => { for (const k in o) if (!(k in n)) delete o[k]; for (const k of Object.keys(n)) if (k !== '__proto__') o[k] = n[k]; return o }
  const plats = s.platforms.map((p, i) => m.platforms[i] ? lay(m.platforms[i], p) : p)
  const fighters = s.fighters.map((f, i) => {
    const ground = f.ground ? plats[s.platforms.indexOf(f.ground)] || null : null
    const ledge = f.ledge && f.ledge.p ? { p: plats[s.platforms.indexOf(f.ledge.p)], side: f.ledge.side } : f.ledge
    const o = lay(m.fighters[i], f); o.ground = ground; if (ledge) o.ledge = ledge
    return o
  })
  const reuse = (old, neu) => neu.map((n, i) => old[i] && old[i].kind === n.kind ? lay(old[i], n) : n)
  const items = reuse(m.items, s.items), shots = reuse(m.shots, s.shots), events = m.events, stage = m.stage
  lay(m, s)
  Object.assign(m, { platforms: plats, fighters, items, shots, events, stage })
}

function sane(snap, m) {
  return snap && snap.stage === m.stage && Array.isArray(snap.fighters) && snap.fighters.length === m.fighters.length && Array.isArray(snap.platforms) && snap.platforms.length === m.platforms.length &&
    Array.isArray(snap.items) && Array.isArray(snap.shots) && snap.items.length < 40 && snap.shots.length < 80 &&
    snap.fighters.every((f, i) => Number.isFinite(f.x) && Number.isFinite(f.y) && f.def === m.fighters[i].def && f.i === i)
}

/** app: { ctx, screens, portraits, stagePreview, start(cfg), end(), toTitle(), waiting(text) } */
export function createOnline(app) {
  const { ctx, screens } = app
  const save = ctx.save.data
  let link = null, stopWaiting = null, isHost = false, live = false
  let lobby = null // { mine, theirs, stage, stocks, items, hazards } once joined
  let rtt = 0, pingTimer = null
  // The fight
  let fight = null

  const btn = (label, onclick, cls, sub) => { const b = el('button', cls || '', label, sub ? el('small', '', sub) : null); b.type = 'button'; b.onclick = onclick; return b }
  const say = (title, onBack, right, ...kids) => screens.custom('dim', title, onBack, right, ...kids)
  const note = (text, cls) => el('div', 'ri-info' + (cls ? ' ' + cls : ''), text)
  const send = (data, fast) => !!link && link.send(data, fast)

  function drop() {
    if (stopWaiting) { stopWaiting(); stopWaiting = null }
    clearInterval(pingTimer); pingTimer = null
    if (link) { const l = link; link = null; l.send({ t: 'bye' }); setTimeout(() => l.end(), 60) }
    live = false; lobby = null; fight = null
  }
  function lost(why) {
    const inFight = !!fight
    drop()
    if (inFight) app.toTitle()
    say('Link lost', home, [], note(why), el('div', 'ri-opts', btn('Play online again', home, 'go'), btn('Menu', () => { screens.title() })))
  }

  // ---- joining

  function home() {
    drop()
    if (!linkWorks()) return say('Play online', () => screens.title(), [], note('This browser cannot make direct connections, so online play will not work in it.'))
    say('Play online', () => screens.title(), [],
      note('Fight a friend on another device. One of you hosts and sends a link. The other taps it and sends a link back. No account and no server: the two devices talk to each other directly.'),
      el('div', 'ri-menu', btn('Host a match', host, 'go', 'Make an invite link to send'), btn('Join a match', () => joinAsk(), '', 'You were sent an invite')))
  }

  function connect() {
    isHost = false
    link = new Link({
      open() {
        if (stopWaiting) { stopWaiting(); stopWaiting = null }
        live = true; ctx.audio.play('confirm')
        const mine = FIGHTERS.some(f => f.id === save.fighter) ? save.fighter : FIGHTERS[0].id
        lobby = { mine, theirs: null, stage: STAGES.some(s => s.id === save.stage) ? save.stage : STAGES[0].id, stocks: [1, 2, 3, 5].includes(save.stocks) ? save.stocks : 3, items: !!save.items, hazards: !!save.hazards, version: null }
        send({ t: 'hi', v: PROTO, pick: mine })
        if (isHost) sendSettings()
        pingTimer = setInterval(() => send({ t: 'ping', at: performance.now() }), 1000)
        showLobby()
      },
      close: lost,
      message: hear,
    })
    return link
  }

  async function host() {
    drop(); say('Host a match', home, [], note('Making your invite. This takes a few seconds.'))
    let code
    try { connect(); isHost = true; code = await link.invite() } catch (e) { drop(); return say('Host a match', home, [], note(e.message), el('div', 'ri-opts', btn('Try again', host, 'go'))) }
    if (!link) return
    const url = inviteUrl(ID, code), err = el('div', 'ri-info ri-err'), status = note('Waiting for their reply…')
    err.hidden = true
    const field = el('input', 'ri-code'); field.type = 'text'; field.placeholder = 'or paste their reply here'; field.autocapitalize = 'off'; field.autocomplete = 'off'; field.spellcheck = false; field.setAttribute('aria-label', 'Reply code')
    const take = async text => { try { await link.accept(codeOf(text)); err.hidden = true; status.textContent = 'Reply accepted. Connecting…' } catch (e) { err.textContent = e.message; err.hidden = false } }
    stopWaiting = waitForReply(take)
    say('Host a match', home, [],
      note('1. Send this invite link to your friend.'),
      el('div', 'ri-opts', btn('Share invite link', () => give(url, 'Fight me in Ruckus Isles'), 'go'), btn('Copy link', () => copy(url))),
      note('2. They send a link back. Tap it, then come back to this tab: the match connects by itself. Do it within a minute or two, or make a new invite.'),
      el('div', 'ri-opts', field, btn('Connect', () => take(field.value))),
      status, err,
      el('div', 'ri-opts', btn('New invite', host)))
  }

  function joinAsk(problem) {
    drop()
    const field = el('input', 'ri-code'); field.type = 'text'; field.placeholder = 'paste the invite link or code'; field.autocapitalize = 'off'; field.autocomplete = 'off'; field.spellcheck = false; field.setAttribute('aria-label', 'Invite code')
    const err = problem ? el('div', 'ri-info ri-err', problem) : null
    say('Join a match', home, [],
      note('Tapping your friend\'s invite link brings you straight in. If it did not, paste the link or code here.'), err,
      el('div', 'ri-opts', field, btn('Join', () => field.value.trim() ? join(codeOf(field.value)) : field.focus(), 'go')))
  }

  async function join(invite) {
    drop(); say('Join a match', home, [], note('Making your reply. This takes a few seconds.'))
    let code
    try { connect(); code = await link.join(invite) } catch (e) { drop(); return joinAsk(e.message || 'That invite did not work. Ask for a new one.') }
    if (!link) return
    const url = replyUrl(code)
    say('Join a match', home, [],
      note('Last step. Send this reply link back to your friend, then stay on this screen. You are in as soon as they tap it.'),
      el('div', 'ri-opts', btn('Share reply link', () => give(url, 'My reply for Ruckus Isles'), 'go'), btn('Copy link', () => copy(url))),
      note('Waiting for your friend…'))
  }

  const codeOf = text => { const t = String(text).trim(), m = /#(?:reply|join)=(?:[a-z0-9-]+\.)?([\w-]+)/.exec(t); return m ? m[1] : t }
  async function give(url, text) { const r = await share(url, text); if (r === 'copied') ctx.toast('Link copied. Paste it into a message to your friend.'); else if (r === 'failed') ctx.toast('Could not share here. Use Copy link.') }
  async function copy(url) { ctx.toast(await copyText(url) ? 'Link copied' : 'Could not copy here. Use Share.') }

  // ---- the lobby

  const sendSettings = () => send({ t: 'set', stage: lobby.stage, stocks: lobby.stocks, items: lobby.items, hazards: lobby.hazards })

  function showLobby() {
    if (!lobby) return
    const face = id => { const i = el('img', 'ri-face'); i.src = app.portraits[id + 0]; i.alt = ''; return i }
    const who = (tag, id) => el('span', 'ri-slot ri-seat', id ? face(id) : el('span', 'ri-face', '?'), el('span', '', el('b', '', tag), el('small', '', id ? fighterById(id).name : 'Choosing…')))
    const roster = el('div', 'ri-roster')
    for (const f of Object.values(CLASSES).flatMap(c => c.ids).map(fighterById)) {
      const img = el('img'); img.src = app.portraits[f.id + 0]; img.alt = ''
      const b = btn(img, () => { lobby.mine = f.id; save.fighter = f.id; ctx.save.commit(); send({ t: 'pick', id: f.id }); ctx.audio.play('click'); showLobby() })
      b.append(f.name); b.setAttribute('aria-pressed', String(f.id === lobby.mine))
      if (f.id === lobby.mine) b.dataset.first = '1'
      roster.append(b)
    }
    const stage = stageById(lobby.stage)
    const opts = el('div', 'ri-opts')
    if (isHost) {
      const cycle = (label, key, values, names = v => v) => btn(`${label}: ${names(lobby[key])}`, () => { lobby[key] = values[(values.indexOf(lobby[key]) + 1) % values.length]; ctx.audio.play('click'); sendSettings(); showLobby() })
      opts.append(cycle('Isle', 'stage', STAGES.map(s => s.id), id => stageById(id).name), cycle('Lives', 'stocks', [1, 2, 3, 5]), cycle('Items', 'items', [true, false], v => v ? 'On' : 'Off'), cycle('Hazards', 'hazards', [true, false], v => v ? 'On' : 'Off'))
    } else opts.append(note(`${stage.name} · ${lobby.stocks} ${lobby.stocks === 1 ? 'life' : 'lives'} · items ${lobby.items ? 'on' : 'off'} · hazards ${lobby.hazards ? 'on' : 'off'}. Your friend, the host, sets these.`))
    const old = lobby.version != null && lobby.version !== PROTO
    const go = isHost ? btn('Start match ›', begin, 'go') : el('span', 'ri-note', 'The host starts the match')
    if (isHost) go.disabled = !lobby.theirs || old
    const mine = fighterById(lobby.mine)
    say('Online lobby', leave, [go],
      el('div', 'ri-lineup', who('You', lobby.mine), el('i', '', 'vs'), who('Friend', lobby.theirs), el('span', 'ri-note ri-ping', rtt ? `Round trip ${rtt} ms` : 'Connected')),
      old ? note('One of you has an older copy of the game. Both of you: reload Arcadia, then join again.', 'ri-err') : null,
      opts, roster, note(`${mine.name}, ${mine.title}. ${mine.blurb}`))
  }

  function begin() {
    if (!isHost || !lobby || !lobby.theirs) return
    const cfg = { stage: lobby.stage, stocks: lobby.stocks, items: lobby.items, hazards: lobby.hazards, seed: (Math.random() * 4294967296) >>> 0, ids: [lobby.mine, lobby.theirs] }
    send({ t: 'start', cfg })
    launch(cfg)
  }

  function launch(cfg) {
    fight = { tick: 0, heard: 0, frozen: false, heldByPeer: false,
      // referee
      queue: new Map(), ack: -1, last: noInput(), history: [],
      // friend
      seq: 0, pending: [], hostIn: new Map(), lastHost: noInput(), lastHostTick: -1, snap: null, base: 0 }
    app.start({
      mode: 'online', stage: cfg.stage, stocks: cfg.stocks, items: cfg.items, hazards: cfg.hazards, seed: cfg.seed,
      players: cfg.ids.map((id, i) => ({ id, human: true, team: i })),
      again: () => { if (live) showLobby(); else home() },
    })
  }

  function leave() { drop(); screens.title() }

  // ---- messages from the other device

  function hear(d, fast) {
    if (!d || typeof d !== 'object' || typeof d.t !== 'string') return
    if (fast) return hearFast(d)
    switch (d.t) {
      case 'hi': if (lobby) { lobby.version = d.v; if (fighterById(d.pick).id === d.pick) lobby.theirs = d.pick; if (!fight) showLobby() } break
      case 'pick': if (lobby && typeof d.id === 'string' && fighterById(d.id).id === d.id) { lobby.theirs = d.id; if (!fight) showLobby() } break
      case 'set': if (lobby && !isHost && STAGES.some(s => s.id === d.stage) && [1, 2, 3, 5].includes(d.stocks)) { Object.assign(lobby, { stage: d.stage, stocks: d.stocks, items: !!d.items, hazards: !!d.hazards }); if (!fight) showLobby() } break
      case 'start': {
        const c = d.cfg
        if (isHost || !lobby || !c || !STAGES.some(s => s.id === c.stage) || ![1, 2, 3, 5].includes(c.stocks) || !Array.isArray(c.ids) || c.ids.length !== 2 || !c.ids.every(id => typeof id === 'string' && fighterById(id).id === id) || !Number.isFinite(c.seed)) break
        launch({ stage: c.stage, stocks: c.stocks, items: !!c.items, hazards: !!c.hazards, seed: c.seed >>> 0, ids: c.ids })
        break
      }
      case 'over': if (fight && !isHost && typeof d.m === 'string') { fight.final = d.m } break
      case 'hold': if (fight) fight.heldByPeer = !!d.on; break
      case 'ping': if (Number.isFinite(d.at)) send({ t: 'pong', at: d.at }); break
      case 'pong': if (Number.isFinite(d.at)) { rtt = Math.max(1, Math.round(performance.now() - d.at)); if (lobby && !fight) { const p = document.querySelector('.ri-ping'); if (p) p.textContent = `Round trip ${rtt} ms` } } break
      case 'bye': lost('Your friend left.'); break
    }
  }

  function hearFast(d) {
    const f = fight
    if (!f) return
    f.heard = performance.now()
    if (d.t === 'i' && isHost && Array.isArray(d.l)) { // the friend's presses, each sent several times over in case one is lost
      for (const e of d.l.slice(-12)) if (Array.isArray(e) && Number.isInteger(e[0]) && e[0] > f.ack && e[0] < f.ack + 600 && !f.queue.has(e[0])) f.queue.set(e[0], dec(e[1]))
    } else if (d.t === 'h' && !isHost && Array.isArray(d.l)) { // the host's presses, by update number
      for (const e of d.l.slice(-12)) if (Array.isArray(e) && Number.isInteger(e[0]) && e[0] > f.base && !f.hostIn.has(e[0])) { f.hostIn.set(e[0], dec(e[1])); if (e[0] > f.lastHostTick) { f.lastHostTick = e[0]; f.lastHost = f.hostIn.get(e[0]) } }
    } else if (d.t === 's' && !isHost && Number.isInteger(d.k) && Number.isInteger(d.a) && typeof d.m === 'string' && d.m.length < 60000) {
      if (!f.snap || d.k > f.snap.k) f.snap = { k: d.k, a: d.a, m: d.m }
    }
  }

  // ---- the fight

  const hostAt = (f, t) => f.hostIn.get(t) || held(f.lastHost)

  /** One update of an online fight. Returns false while it has to wait for the other device. */
  function stepFight(m, local) {
    const f = fight, now = performance.now()
    if (!f || !link) return false
    if (!f.heard) f.heard = now
    if (!isHost && f.final) { // the referee's last word
      try { const s = unpackMatch(f.final); if (sane(s, m)) adopt(m, s) } catch (e) {}
      f.final = null; f.done = true; m.events.length = 0
      app.end()
      return false
    }
    if (f.done) return false
    const stalled = now - f.heard > STALL_MS || f.heldByPeer
    if (stalled !== f.frozen) { f.frozen = stalled; app.waiting(stalled ? (f.heldByPeer ? 'Your friend paused' : 'Waiting for your friend…') : '') }
    if (stalled) { if (isHost) send({ t: 'h', l: f.history }, true); else send({ t: 'i', l: f.pending.slice(-8).map(p => [p.n, enc(p.inp)]) }, true); return false }

    if (isHost) {
      let inp
      const q = f.queue
      if (q.has(f.ack + 1)) { inp = q.get(f.ack + 1); q.delete(f.ack + 1); f.ack++ }
      else if (q.size) { const n = Math.min(...q.keys()); inp = q.get(n); q.delete(n); f.ack = n } // one was lost for good: move on
      else inp = held(f.last)
      while (q.size > 4) { const n = Math.min(...q.keys()); inp = merge(inp, q.get(n)); q.delete(n); f.ack = n } // fallen behind: catch up without losing a press
      f.last = inp
      step(m, [local, inp]); f.tick++
      f.history.push([f.tick, enc(local)]); if (f.history.length > 8) f.history.shift()
      send({ t: 'h', l: f.history }, true)
      if (f.tick % SNAP_EVERY === 0) send({ t: 's', k: f.tick, a: f.ack, m: shrink(packMatch(m)) }, true)
      return true
    }

    if (f.snap) {
      const s = f.snap; f.snap = null
      let snap = null
      try { snap = unpackMatch(s.m) } catch (e) {}
      if (snap && sane(snap, m)) {
        f.pending = f.pending.filter(p => p.n > s.a)
        adopt(m, snap); f.base = s.k
        for (const k of f.hostIn.keys()) if (k <= s.k) f.hostIn.delete(k)
        let j = 0
        for (const p of f.pending) step(m, [hostAt(f, s.k + ++j), p.inp]) // play again what the referee has not heard yet
        f.tick = s.k + f.pending.length
      }
    }
    const rec = { n: f.seq++, inp: local }
    f.pending.push(rec); if (f.pending.length > 90) f.pending.shift()
    f.tick++
    step(m, [hostAt(f, f.tick), local])
    send({ t: 'i', l: f.pending.slice(-8).map(p => [p.n, enc(p.inp)]) }, true)
    return true
  }

  return {
    get active() { return live },
    get host() { return isHost },
    get mine() { return isHost ? 0 : 1 },
    get rtt() { return rtt },
    get fight() { return fight },
    get link() { return link },
    /** From the title screen, or from an invite link that opened the game. */
    open() { const invite = takeInvite(ID); if (invite) join(invite); else home() },
    /** True when the game was opened by a friend's invite link. */
    get invited() { return hasInvite(ID) },
    step: stepFight,
    /** Referee only: the match is decided. The friend gets the final state on the lane that cannot lose it. */
    over(m) { if (isHost && fight) { fight.done = true; send({ t: 'over', m: packMatch(m) }) } },
    hold(on) { if (fight) send({ t: 'hold', on }) },
    /** The match is over and the results are up. */
    finished() { fight = null },
    leave,
    close: drop,
  }
}
