import { h, openLayer, topLayer, ask, toast, moveFocus } from './shell/dom.js'
import { catalog, infoOf, titleOf, filters, playersText } from './shell/catalog.js'
import { versionLine, versionText, version } from './shell/version.js'
import { Session } from './shell/session.js'
import { openSaves, openSettings, openSync, openChanges, openOffline, syncText, resolveConflicts, saveLine } from './shell/panels.js'
import { offline, initOffline, onOffline, offlineText, fetchUpdate } from './shell/offline.js'
import { android, handleBack, holdScreen, releaseScreen } from './shell/android.js'
import { openInstall, canInstall, welcome } from './shell/install.js'
import * as S from './core/saves.js'
import { Sync } from './core/sync.js'
import { Input } from './core/input.js'
import { audio } from './core/audio.js'
import { askForProtectedStorage, read, write, remove } from './core/store.js'
import { settings, setSetting, setDifficulty, difficultyFor, DIFFICULTIES } from './core/settings.js'

const gameIds = catalog.map(g => g.id)
const sync = new Sync(gameIds)
const input = new Input()
document.documentElement.dataset.input = input.device
let session = null, menu = null
let selected = infoOf(settings.lastGame) || catalog[0]
let filter = 'all'

// ---- menu
const ICONS = {
  plane: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15.5v-1.8l-7.4-4.6V4.3a1.6 1.6 0 0 0-3.2 0v4.8L3 13.7v1.8l7.4-2.2v4.6l-2 1.5V21l3.6-1 3.6 1v-1.600l-2-1.500v-4.600z"/></svg>',
  sync: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.6 10.2A6.8 6.8 0 0 0 5.7 8.5 5.2 5.2 0 0 0 6.2 19h12a4.4 4.4 0 0 0 .4-8.8zM12 9.5l4 4h-2.7v3.5h-2.6v-3.5H8z"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2L7.5 6 12 10V7a5 5 0 0 1 4.6 7l1.5 1.500A7 7 0 0 0 12 5zM12 17a5 5 0 0 1-4.6-7L5.9 8.500A7 7 0 0 0 12 19v3l4.5-4L12 14z"/></svg>',
}

function buildMenu() {
  const windows = h('div.windows', { role: 'group', 'aria-label': 'Games' })
  const chips = h('div.chips', { role: 'group', 'aria-label': 'Show' })
  const info = h('div.info')
  const signs = h('div.signs')

  const drawWindows = () => {
    const options = filters(settings.recent || [])
    const [, , test] = options.find(o => o[0] === filter) || options[0]
    const shown = catalog.filter(test)
    if (filter === 'recent') shown.sort((a, b) => settings.recent.indexOf(a.id) - settings.recent.indexOf(b.id))
    if (!shown.includes(selected)) selected = shown[0]
    chips.hidden = options.length < 2
    if (chips.childElementCount !== options.length) {
      chips.replaceChildren(...options.map(([id, label]) => h('button', { 'data-id': id, onclick() { audio.play('click'); filter = id; drawWindows(); drawInfo(); windows.scrollTop = 0 } }, label)))
    }
    // Kept in place when the choice changes, so the row doesn't jump back to its start.
    for (const c of chips.children) c.setAttribute('aria-pressed', String(c.dataset.id === filter))
    const tile = g => h('button.window' + (g.ready ? '' : '.soon'), {
      'aria-pressed': String(g === selected), 'aria-label': g.title + (g.ready ? '' : ', coming soon'), 'data-id': g.id,
      'data-first': g === selected,
      onclick() { audio.play('click'); if (g === selected && g.ready) return play(); select(g) },
      onfocus() { if (input.device !== 'touch' && this.matches(':focus-visible')) select(g) },
    }, h('span.frame', h('span.view', { html: g.art }), g.ready ? null : h('span.badge', 'Soon')), h('span.name', g.title))
    const main = shown.filter(g => g.main), more = shown.filter(g => !g.main), kept = windows.scrollTop
    windows.replaceChildren(...filter === 'recent' ? shown.map(tile)
      : [...main.map(tile), main.length && more.length ? h('h3', 'More games') : '', ...more.map(tile)].filter(Boolean))
    windows.scrollTop = kept
    showEdges()
  }

  /** Fades whichever end of the category row has more to scroll to. */
  const showEdges = () => {
    chips.classList.toggle('more-left', chips.scrollLeft > 4)
    chips.classList.toggle('more-right', chips.scrollLeft < chips.scrollWidth - chips.clientWidth - 4)
  }
  chips.onscroll = showEdges
  chips.onwheel = e => { if (chips.scrollWidth > chips.clientWidth && !e.deltaX) { chips.scrollLeft += e.deltaY; e.preventDefault() } }

  const select = g => {
    if (selected === g) return
    selected = g
    setSetting('lastGame', g.id)
    windows.querySelectorAll('.window').forEach(w => w.setAttribute('aria-pressed', String(w.dataset.id === g.id)))
    drawInfo()
  }

  const drawInfo = () => {
    const g = selected, ready = g.ready
    const save = S.getSave(g.id, 'auto') || S.latestSave(g.id)
    const diff = difficultyFor(g.id)
    const note = h('p.dimtext', diff.note)
    const seg = h('div.seg', { role: 'group', 'aria-label': 'Difficulty' })
    const drawSeg = () => seg.replaceChildren(...Object.values(DIFFICULTIES).map(d => h('button', { 'aria-pressed': String(d.id === difficultyFor(g.id).id), onclick() { audio.play('click'); setDifficulty(g.id, d.id); note.textContent = d.note; drawSeg(); seg.querySelector('[aria-pressed=true]').focus() } }, d.label)))
    drawSeg()
    info.scrollTop = 0
    info.replaceChildren(...[
      h('span.frame.hero', h('span.view', { html: g.art })),
      h('div.about', h('p.kind', `${g.kind} · ${playersText(g)}`), h('h2', g.title), h('p', g.text)),
      ready ? h('div.actions',
        save ? h('button.primary.big', { onclick: play }, h('b', 'Continue'), h('span', saveLine(save))) : h('button.primary.big', { onclick: () => start(g.id, null) }, h('b', 'Play')),
        h('div.row', save ? h('button', { onclick: () => newGame(g.id) }, 'New game') : null, h('button', { onclick: () => openSaves(g.id, { gameIds, onLoad: (rec, close) => load(rec, close) }) }, 'Saves')),
      ) : h('div.actions', h('p.soonnote', 'Coming soon')),
      ready ? h('div.difficulty', seg, note) : null,
    ].filter(Boolean))
  }

  const drawSigns = () => {
    const [text] = offlineText()
    const on = offline.state === 'ready'
    signs.replaceChildren(
      h('button.sign' + (on ? '.lit' : offline.state === 'failed' || offline.state === 'needs-icon' ? '.warn' : ''), { onclick: () => openOffline(catalog.filter(g => g.ready)) }, h('i', { html: ICONS.plane }), h('span', text)),
      h('button.sign' + (sync.state === 'ok' ? '.lit' : sync.state === 'error' ? '.warn' : ''), { 'aria-label': `Sync. ${syncText(sync)}`, onclick: syncPanel }, h('i', { html: ICONS.sync }), h('span', syncText(sync))),
      ...(offline.onDisk && !sync.config ? [] : [h('button.sign.refresh' + (refreshing ? '.spin' : offline.updateReady ? '.lit' : ''), { disabled: refreshing, 'aria-label': 'Refresh', onclick: refreshAll }, h('i', { html: ICONS.refresh }), h('span', refreshing ? 'Refreshing' : offline.updateReady ? 'Update ready' : 'Refresh'))]))
  }

  menu = { drawInfo, drawSigns, drawWindows }
  drawWindows(); drawInfo(); drawSigns()
  return h('main.menu',
    h('header.top', h('h1', 'Arcadia'), signs, h('button', { onclick: settingsPanel }, 'Settings'),
      document.fullscreenEnabled && !offline.installed ? h('button.wide', { onclick: toggleFullscreen }, 'Full screen') : null, chips),
    windows, info, h('p.version', h('button', { onclick: openChanges, 'aria-label': `${versionText}. See what changed` }, versionText), canInstall ? h('button', { onclick: openInstall }, 'Install') : null))
}

const refresh = () => { if (menu) { menu.drawWindows(); menu.drawInfo(); menu.drawSigns() } }
const syncPanel = () => openSync({ sync, onSynced: afterSync })
const settingsPanel = () => openSettings({ games: catalog.filter(g => g.ready), openSyncMenu: session ? null : syncPanel })
function toggleFullscreen() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}) }

/** Brings in newer saves and the newest version, then reloads if there was one. */
let refreshing = false
async function refreshAll() {
  if (refreshing) return
  if (navigator.onLine === false) return toast('You’re offline. The games still work, and you can refresh later.')
  refreshing = true; menu.drawSigns()
  const [synced, update] = await Promise.all([sync.run(), offline.onDisk ? 'none' : fetchUpdate()])
  refreshing = false
  if (update === 'new' && !session && !starting) { write('updated', true); location.reload(); return }
  menu.drawSigns()
  if (sync.config && !synced) toast(sync.error || 'Your saves could not sync. They’re safe on this device.')
  else if (update === 'failed') toast('Could not check for a new version. Try again in a minute.')
  else toast((offline.onDisk ? '' : 'You have the newest version') + (sync.config ? (offline.onDisk ? 'Saves synced' : ', and your saves are synced') : ''))
  afterSync()
}

async function afterSync() {
  if (session) return
  await askConflicts()
  refresh()
}
let asking = false
async function askConflicts() {
  if (asking || !Object.keys(S.conflicts()).length) return
  asking = true
  try { await resolveConflicts(gameIds) } finally { asking = false }
  if (sync.config) sync.run().then(refresh)
}

// ---- starting a game
async function play() {
  const id = selected.id
  // A sync may be bringing a newer save from the other device: give it a moment.
  if (sync.running) {
    toast('Checking for a newer save')
    await Promise.race([sync.running, new Promise(r => setTimeout(r, 5000))])
    if (session) return
  }
  if (S.conflicts()[`${id}/auto`]) { await askConflicts(); if (S.conflicts()[`${id}/auto`]) return }
  start(id, S.getSave(id, 'auto') || S.latestSave(id))
}

/** The autosave is about to be replaced. If it's the only copy of some progress, offer to keep it. */
async function protectAutosave(id) {
  if (!S.autosaveIsOnlyCopy(id)) return true
  const auto = S.getSave(id, 'auto'), free = S.emptySlot(id)
  const pick = await ask('Keep your current progress?', [saveLine(auto), free ? 'It’s only in the autosave, which the next game replaces.' : 'It’s only in the autosave, which the next game replaces. All three slots are full, so free one first if you want to keep it.'],
    [{ label: 'Cancel' }, { label: 'Replace it', value: 'drop', danger: true }, ...(free ? [{ label: `Save it to slot ${free}`, value: 'keep', primary: true }] : [])])
  if (!pick) return false
  if (pick === 'keep') S.copySave(auto, free)
  return true
}
async function newGame(id) { if (await protectAutosave(id)) start(id, null) }
async function load(rec, close) {
  if (rec.slot !== 'auto' && !S.sameData(rec, S.getSave(rec.game, 'auto')) && !await protectAutosave(rec.game)) return
  close(); start(rec.game, rec)
}

let starting = false
async function start(id, save) {
  if (starting || session) return
  starting = true
  askForProtectedStorage()
  audio.unlock(); audio.resume(); audio.play('confirm')
  holdScreen(infoOf(id).orientation || 'landscape', () => session || starting)
  if (save) setDifficulty(id, save.difficulty)
  const loading = openLayer(() => h('div.loading', h('h2', titleOf(id)), h('p', 'Loading…')), { onBack: null, className: 'solid' })
  document.documentElement.dataset.playing = id
  await new Promise(r => setTimeout(r, 60)) // let the loading screen draw before heavy work
  try {
    const game = await infoOf(id).load() // its code runs now, for the first time
    setSetting('recent', [id, ...(settings.recent || []).filter(x => x !== id)].slice(0, 6))
    session = new Session(game, infoOf(id), { save, input, onPause: pause, onExit: exit, onCrash: crash })
    sync.activeGame = id
    if (await session.start()) { loading.close(); if (document.activeElement && !session.ui.contains(document.activeElement)) document.activeElement.blur(); session.resume() }
  } catch (e) { loading.close(); crash(e) }
  starting = false
}

function controlsHelp() {
  const set = Object.values(session.game.controls.sets).find(s => !s.ui)
  if (!set || input.device === 'touch') return null
  const words = s => s.replace(/([A-Z0-9])/g, ' $1').replace(/^./, c => c.toUpperCase())
  const key = k => ({ ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', Mouse0: 'Click', Mouse2: 'Right click' })[k] || k.replace(/^(Key|Digit)/, '')
  const rows = [
    ...Object.entries(set.axes || {}).map(([n, a]) => [a.label || words(n), [...(a.neg || []).slice(0, 1), ...(a.pos || []).slice(0, 1)].map(key).join(' '), a.pad || '']),
    ...Object.entries(set.actions || {}).map(([n, a]) => [a.label || words(n), (a.keys || []).map(key).join(' or '), (a.pad || []).join(' or ')]),
  ]
  return h('details', h('summary', 'Controls'), h('table', h('tr', h('th', ''), h('th', 'Keyboard'), h('th', 'Controller')), rows.map(r => h('tr', r.map(c => h('td', c))))))
}

let pauseLayer = null
function pause() {
  // Escape also lands here when a dialog is open, or in the menu.
  const top = topLayer()
  if (!session || starting || !session.running) { if (top && top.onBack) { audio.play('back'); top.onBack() } return }
  if (pauseLayer) return
  session.pause()
  if (document.pointerLockElement) document.exitPointerLock()
  const extra = session.instance.pauseItems ? session.instance.pauseItems() : []
  pauseLayer = openLayer(close => {
    const resume = () => { close(); pauseLayer = null; session.resume() }
    pause.resume = resume
    return h('div.sheet.pause', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Paused' },
      h('h2', 'Paused'), h('p.dimtext', `${titleOf(session.game.id)}, ${session.difficulty.label}`), h('p.dimtext', sync.config ? syncText(sync) : 'Saved on this device'),
      h('button.primary', { 'data-first': true, onclick: resume }, 'Resume'),
      extra.map(x => h('button', { onclick() { resume(); try { x.run() } catch (e) { crash(e) } } }, x.label)),
      h('button', { onclick: () => openSaves(session.game.id, { gameIds, saveHere: slot => session.saveToSlot(slot) }) }, 'Save to a slot'),
      h('button', { onclick: settingsPanel }, 'Settings'),
      h('button', { onclick: exit }, 'Back to menu'),
      controlsHelp(), versionLine())
  }, { className: 'dim', onBack: () => pause.resume() })
  if (sync.config) sync.schedule()
}

function leave() {
  if (pauseLayer) { pauseLayer.close(); pauseLayer = null }
  if (session) { session.destroy(); session = null }
  sync.activeGame = null
  releaseScreen()
  delete document.documentElement.dataset.playing
}

function exit() {
  if (!session) return
  session.pause()
  leave()
  refresh()
  if (sync.config) sync.run().then(afterSync)
}

function crash(e) {
  const id = session ? session.game.id : selected.id
  leave(); refresh()
  ask(`${titleOf(id)} stopped`, [e.message, 'Your progress is safe up to the last checkpoint.', versionLine()], [{ label: 'Back to menu' }, { label: 'Open it again', value: true, primary: true }])
    .then(again => { if (again) play() })
}

// ---- wiring
input.onPause = pause
input.onNav = dir => {
  if (session && session.running) {
    if (dir === 'ok') { if (document.activeElement && session.ui.contains(document.activeElement)) document.activeElement.click(); else moveFocus('down', session.ui) } else if (dir !== 'back') moveFocus(dir, session.ui)
    return
  }
  const top = topLayer()
  if (!top) return
  if (dir === 'back') { if (top.onBack) top.onBack() } else if (dir === 'ok') { audio.unlock(); if (document.activeElement) document.activeElement.click() } else moveFocus(dir, top.el)
}
// Controllers have no events, so the menu looks a few times a second, and only while one is connected.
setInterval(() => { if (menu && !session && !document.hidden && sync.config) menu.drawSigns() }, 60000) // “5 minutes ago”
setInterval(() => { if (!document.hidden && !(session && session.running) && input.pads().length) input.pollPads() }, 60)

for (const type of ['pointerup', 'keydown']) window.addEventListener(type, () => { if (!session || session.running) { audio.unlock(); quietSoon() } }, true)
let quiet = 0
function quietSoon() { // an open audio device costs battery even when silent
  clearTimeout(quiet)
  quiet = setTimeout(() => { if (!session && !starting) { audio.suspend(); audio.suspended = false } }, 2500)
}

function goingAway() { if (session && session.running) pause(); else if (session) session.save(); if (sync.config && sync.timer) sync.run() }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) goingAway()
  else if (!session && sync.config) sync.run().then(afterSync)
})
window.addEventListener('pagehide', goingAway)
// On Android, Back leaves full screen before anything else.
document.addEventListener('fullscreenchange', () => { if (android && !document.fullscreenElement && session && session.running) pause() })
handleBack(() => session || starting || topLayer() !== baseLayer, pause)
window.addEventListener('online', () => { if (sync.config) sync.run().then(afterSync) })
window.addEventListener('resize', () => { if (!session && !topLayer().el.querySelector('.sheet')) menu.drawWindows() })
window.addEventListener('contextmenu', e => { if (session) e.preventDefault() })
document.addEventListener('gesturestart', e => e.preventDefault())
document.addEventListener('dblclick', e => e.preventDefault())
S.onSaved(() => { sync.schedule(); if (session && session.running) showSaved() })
const savedSign = h('div.toast', 'Saved')
let savedTimer = 0
function showSaved() { // one sign, however many checkpoints pass
  document.getElementById('toasts').append(savedSign)
  clearTimeout(savedTimer); savedTimer = setTimeout(() => savedSign.remove(), 1400)
}
sync.onChange(() => { if (menu) menu.drawSigns() })
onOffline(refresh)

const baseLayer = openLayer(buildMenu, { onBack: null, className: 'base', focus: false })
menu.drawWindows() // again, now that the category row has a width
const chosen = document.querySelector('.window[aria-pressed=true]')
if (chosen) chosen.scrollIntoView({ block: 'nearest' })
initOffline()
if (read('updated')) { remove('updated'); toast(`Updated to the newest version, ${version.number}`) }
if (sync.config) sync.run().then(afterSync)
else askConflicts()
welcome(gameIds)

if (__DEV__) {
  window.__shell = {
    get session() { return session }, sync, S, input, audio, start,
    step(n = 1) { session.stopLoop(); for (let i = 0; i < n; i++) session.step(); session.instance.render(0, n / 60) },
    press(action, on) { input.touchPress(action, on) },
  }
  const p = new URLSearchParams(location.hash.slice(1))
  if (p.get('quality')) settings.quality = p.get('quality')
  if (infoOf(p.get('play'))) { if (p.get('difficulty')) setDifficulty(p.get('play'), p.get('difficulty')); start(p.get('play'), null) }
}
