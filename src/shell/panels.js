import { h, openLayer, ask, toast, ago, played } from './dom.js'
import { openInstall, canInstall } from './install.js'
import * as S from '../core/saves.js'
import { settings, setSetting, device, renameDevice, reducedMotion } from '../core/settings.js'
import { stepLabel, toStep } from '../core/difficulty.js'
import { audio } from '../core/audio.js'
import { titleOf } from './catalog.js'
import { versionLine, changes, historyUrl } from './version.js'
import { read, write, storageWorks, bytesUsed } from '../core/store.js'
import { offline, offlineText, onOffline, storedGames, storeAll, fetchUpdate } from './offline.js'

export const saveLine = s => [s.summary, `${s.device.id === device.id ? 'this device' : s.device.name}, ${ago(s.savedAt)}`].filter(Boolean).join(' · ')
export const panel = (title, close, ...body) => h('div.sheet', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
  h('header', h('h2', title), h('button.quiet', { onclick: () => { audio.play('back'); close() } }, 'Close')), h('div.body', body, versionLine()))

// ---- export and import
function fileName(rec) { return `arcadia-${rec.game}-${rec.slot === 'auto' ? 'autosave' : 'slot' + rec.slot}.json` }

async function exportSave(rec) {
  const file = new File([JSON.stringify(rec)], fileName(rec), { type: 'application/json' })
  // On a phone the share sheet offers AirDrop and Files. A home screen app can't download files.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }) } catch (e) { if (e.name !== 'AbortError') toast('Sharing did not work on this device.') }
    return
  }
  const url = URL.createObjectURL(file)
  h('a', { href: url, download: file.name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
  toast(`Saved ${file.name} to your downloads`)
}

function pickFile() {
  return new Promise(done => {
    const input = h('input', { type: 'file', accept: '.json,application/json' })
    input.onchange = () => done(input.files[0] || null)
    input.oncancel = () => done(null)
    input.click()
  })
}

/** Import never replaces a save without asking which slot to use. Returns the game id, or null. */
export async function importSave(gameIds) {
  const file = await pickFile()
  if (!file) return null
  let rec
  try {
    if (file.size > 2e6) throw new Error("That file isn't an Arcadia save.")
    let json
    try { json = JSON.parse(await file.text()) } catch (e) { throw new Error("That file isn't an Arcadia save.") }
    rec = S.validate(json, gameIds)
    if (rec.deleted) throw new Error("That file isn't an Arcadia save.")
  } catch (e) { await ask("Can't import that file", e.message, [{ label: 'OK', primary: true }]); return null }
  const slot = await ask(`Import to ${titleOf(rec.game)}`, [saveLine(rec), 'Which slot should it go in?'],
    [{ label: 'Cancel', value: null }, ...['1', '2', '3'].map(s => ({ label: S.getSave(rec.game, s) ? `Replace slot ${s}` : `Slot ${s}`, value: s, primary: s === S.emptySlot(rec.game) }))])
  if (!slot) return null
  S.copySave(rec, slot)
  toast(`Imported to ${titleOf(rec.game)}, slot ${slot}`)
  return rec.game
}

// ---- save slots
/** onLoad(record) starts the game from a save. saveHere(slot) is set while a game is running. */
export function openSaves(game, { onLoad, saveHere, gameIds, onDelete }) {
  openLayer(close => {
    const list = h('div.slots')
    const draw = () => {
      const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null
      list.replaceChildren(...S.listSaves(game).map(({ slot, save }) => row(slot, save)))
      const again = focused && list.querySelector(`[data-k="${focused}"]`)
      if (again) again.focus()
    }
    const row = (slot, save) => {
      const auto = slot === 'auto'
      const name = auto ? 'Autosave' : save && save.name ? save.name : `Slot ${slot}`
      return h('div.slot' + (save ? '' : '.empty'),
        h('div.what', h('b', name), save && !auto && save.name ? h('span.tag', `Slot ${slot}`) : null, save ? h('span.tag', stepLabel(toStep(save.step || save.difficulty))) : null,
          h('p', save ? saveLine(save) : 'Empty'), save ? h('p.dimtext', played(save.playSeconds)) : null),
        h('div.row',
          saveHere && !auto ? h('button.primary', { 'data-k': 's' + slot, async onclick() {
            if (save && !await ask(`Replace ${name}?`, saveLine(save), [{ label: 'Cancel' }, { label: 'Replace', value: true, danger: true }])) return
            try { saveHere(slot); audio.play('confirm'); toast(`Saved to slot ${slot}`) } catch (e) { toast(e.message) }
            draw()
          } }, 'Save here') : null,
          save && onLoad ? h('button' + (saveHere ? '' : '.primary'), { 'data-k': 'l' + slot, onclick() { onLoad(save, close) } }, 'Load') : null,
          save && !auto ? h('button.quiet', { 'data-k': 'n' + slot, onclick: () => rename(slot, save) }, 'Rename') : null,
          save ? h('button.quiet', { 'data-k': 'e' + slot, onclick: () => exportSave(S.getSave(game, slot)) }, 'Export') : null,
          save && !(saveHere && auto) ? h('button.quiet', { 'data-k': 'd' + slot, async onclick() {
            if (!await ask(`Delete ${name}?`, [saveLine(save), 'This also deletes it on your other devices the next time they sync.'], [{ label: 'Cancel' }, { label: 'Delete', value: true, danger: true }])) return
            S.deleteSave(game, slot); draw(); if (onDelete) onDelete()
          } }, 'Delete') : null))
    }
    const rename = async (slot, save) => {
      const input = h('input', { type: 'text', maxLength: 30, value: save.name, 'aria-label': 'Name' })
      if (await ask('Name this save', input, [{ label: 'Cancel' }, { label: 'Save name', value: true, primary: true }])) { S.renameSave(game, slot, input.value); draw() }
    }
    draw()
    return panel(`${titleOf(game)} saves`, close, list,
      h('div.row', h('button', { async onclick() { if (await importSave(gameIds) === game) draw() } }, 'Import a save file')))
  }, { className: 'dim' })
}

// ---- both devices played
export async function resolveConflicts(gameIds) {
  for (const [k, c] of Object.entries(S.conflicts())) {
    const [game, slot] = k.split('/')
    const mine = gameIds.includes(game) && S.getSave(game, slot)
    if (!mine) { S.setConflict(game, slot, null); continue }
    const free = S.emptySlot(game)
    const card = (title, s, choice, pick) => h('button.choice', { onclick: () => pick(choice) }, h('b', title), h('span', s.summary || 'No details'), h('span.dimtext', `${ago(s.savedAt)}, ${played(s.playSeconds)}`), h('em', 'Keep this one'))
    const choice = await new Promise(done => {
      const l = openLayer(close => {
        const pick = v => { close(); done(v) }
        return h('div.sheet.small', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Two versions of this save' },
          h('h2', 'Which save do you want to keep?'),
          h('p', `You played ${titleOf(game)} on two devices before they could sync, so ${slot === 'auto' ? 'the autosave' : 'slot ' + slot} has two versions.`),
          h('div.choices', card('This device', mine, 'mine', pick), card(c.theirs.device.name, c.theirs, 'theirs', pick)),
          h('div.row.end', h('button.quiet', { onclick: () => pick(null) }, 'Decide later'),
            h('button', { disabled: !free, onclick: () => pick('both') }, free ? `Keep both, put ${c.theirs.device.name}’s in slot ${free}` : 'Keep both (needs an empty slot)')))
      }, { className: 'dim', onBack: null })
      l.onBack = () => { l.close(); done(null) }
    })
    if (!choice) return false
    try { S.resolveConflict(game, slot, choice, free) } catch (e) { toast(e.message); return false }
  }
  return true
}

// ---- settings
const segmented = (label, value, options, onpick) => {
  const box = h('div.seg', { role: 'group', 'aria-label': label })
  const draw = v => box.replaceChildren(...options.map(([id, text]) => h('button', { 'aria-pressed': String(id === v), onclick() { audio.play('click'); onpick(id); draw(id); box.querySelector('[aria-pressed=true]').focus() } }, text)))
  draw(value); return box
}
const field = (label, control, note) => h('div.field', h('label', h('span', label), control), note || null)
const slider = (key, min, max, step, after) => h('input', { type: 'range', min, max, step, value: settings[key], oninput() { setSetting(key, +this.value) }, onchange: after || null })
const check = (key, on) => h('input', { type: 'checkbox', checked: on ?? settings[key], onchange() { setSetting(key, this.checked) } })
const QUALITY_NOTE = {
  saver: '30 frames a second, simpler lighting. Longest battery life.',
  balanced: 'Up to 60 frames a second. Lowers detail by itself if this device struggles.',
  max: 'Full detail and resolution. Uses the most battery.',
}
export const NEW_REPO = 'https://github.com/new?name=arcadia-saves&visibility=private'
export const NEW_KEY = 'https://github.com/settings/personal-access-tokens/new?name=Arcadia%20saves&contents=write&expires_in=366'
const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text)

/** One line for the top of the sync menu, the pause screen and the cloud button's label. */
export function syncText(sync) {
  if (!sync.config) return 'Sync is off'
  if (sync.state === 'busy') return 'Syncing…'
  if (sync.state === 'error') return 'Sync needs attention'
  const last = sync.lastOk ? `Last synced ${ago(sync.lastOk)}` : 'Not synced yet'
  return sync.state === 'offline' ? `Offline. ${last}` : last
}

/** Every version, newest first, straight from the commit log. Marks what's new since this was last opened. */
export function openChanges() {
  const seen = read('seenVersion'), at = changes.findIndex(c => c[1] === seen)
  const fresh = seen && at >= 0 ? at : 0
  if (changes.length) write('seenVersion', changes[0][1])
  openLayer(close => panel('What’s changed', close,
    changes.length ? h('ol.changes', changes.map(([number, hash, date, text], i) => h('li',
      h('div', text, i < fresh ? h('span.tag', 'New to you') : null),
      h('span.dimtext', `${number} · ${hash} · ${new Date(date).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })}`)))) : h('p', 'This copy was built without its history.'),
    historyUrl ? h('p', link(historyUrl, 'See every change on GitHub')) : ''), { className: 'dim' })
}

export function openSync({ sync, onSynced }) {
  openLayer(close => panel('Sync', close, syncSection(sync, onSynced)), { className: 'dim' })
}

const size = n => n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n > 0 ? `${Math.max(1, Math.round(n / 1000))} KB` : 'None'

/** What the airplane button opens: which games are stored on this device, the space they use, and a button to download them all. */
export function openOffline(games) {
  openLayer(close => {
    const box = h('section', { 'aria-live': 'polite' }), room = h('p.dimtext')
    let busy = false
    const draw = async () => {
      const copy = await storedGames(), stored = copy ? copy.games : {}
      const missing = games.filter(g => !(g.id in stored)), away = navigator.onLine === false
      const [title, text] = offlineText()
      const count = busy ? 'Downloading every game…' : missing.length ? `${games.length - missing.length} of ${games.length} games are on this device` : `All ${games.length} games are on this device`
      const saves = bytesUsed(), code = copy ? copy.total : 0, inGames = Object.values(stored).reduce((a, b) => a + b, 0)
      box.replaceChildren(h('p.lead', count),
        offline.state === 'ready' && !missing.length ? h('p', offline.onDisk ? text : 'You can turn on airplane mode, close Arcadia and open it again. Every game will start.') : h('p', h('b', title), '. ', text),
        offline.updateReady ? h('p', 'A newer version has downloaded too. It starts the next time you open Arcadia.') : '',
        offline.onDisk || offline.state === 'unsupported' ? '' : h('div.row', h('button.primary', { disabled: busy || away, async onclick() {
          busy = true; draw()
          const found = await fetchUpdate(), ok = await storeAll()
          busy = false; await draw()
          toast(!ok || found === 'failed' ? 'The download didn’t finish. Check your connection and try again.' : 'Every game is downloaded')
        } }, away ? 'You’re offline' : missing.length ? 'Download every game' : 'Download again')),
        canInstall ? h('div.row', h('button', { onclick: openInstall }, 'How to install Arcadia')) : '',
        h('h3', `Storage used: ${size(code + saves)}`), room,
        h('table', h('tr', h('th', 'Game'), h('th', 'Offline'), h('th', 'Game size'), h('th', 'Saves'), h('th')),
          games.map(g => { const ok = g.id in stored; return h('tr', h('td', g.title), h('td' + (ok ? '.good' : '.wait'), ok ? 'Ready' : busy ? 'Downloading' : 'Not yet'), h('td', ok ? size(stored[g.id]) : ''), h('td', size(bytesUsed(`save:${g.id}/`))),
            h('td', S.listSaves(g.id).some(x => x.save) ? h('button.quiet', { 'aria-label': `${g.title} saves`, onclick: () => openSaves(g.id, { gameIds: games.map(x => x.id), onDelete: draw }) }, 'Saves') : '')) }),
          copy ? h('tr', h('td', 'Menu, icons and shared parts'), h('td'), h('td', size(code - inGames)), h('td')) : ''),
        h('p.dimtext', 'The games are almost all code, so they arrive as one small download and there’s little to gain from removing one. To free space, delete saves you no longer need.'))
    }
    draw()
    if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(({ quota }) => { if (quota) room.textContent = `This browser lets Arcadia use up to about ${quota >= 1e9 ? Math.round(quota / 1e9) + ' GB' : size(quota)}.` }).catch(() => {})
    return panel('Offline and storage', close, box)
  }, { className: 'dim' })
}

function savesStatus(gameIds) {
  const waiting = S.conflicts(), rows = []
  for (const g of gameIds) {
    const saves = S.listSaves(g).filter(x => x.save)
    if (!saves.length) continue
    const newest = Math.max(...saves.map(x => x.save.savedAt))
    const state = saves.some(x => waiting[`${g}/${x.slot}`]) ? 'Two versions, choose one' : S.SLOTS.some(s => S.isDirty(g, s)) ? 'Waiting to sync' : 'Synced'
    rows.push(h('tr', h('td', titleOf(g)), h('td', `Saved ${ago(newest)}`), h('td' + (state === 'Synced' ? '.good' : '.wait'), state)))
  }
  return rows.length ? h('table', rows) : h('p.dimtext', 'No saves on this device yet.')
}

function syncSection(sync, onSynced) {
  const box = h('section')
  const draw = () => {
    if (!box.isConnected && box.dataset.on) { off(); clearInterval(clock); return }
    const cfg = sync.config
    if (cfg) {
      const at = sync.lastOk ? new Date(sync.lastOk).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' }) : ''
      const more = { busy: '', offline: 'Your saves are safe on this device and sync when you’re back online.', error: sync.error }[sync.state] ?? ''
      const had = document.activeElement && box.contains(document.activeElement) ? document.activeElement.textContent : null
      box.replaceChildren(h('div', h('p.lead', syncText(sync)), at ? h('p.dimtext', at) : ''),
        more ? h('p' + (sync.state === 'error' ? '.error' : ''), more) : '',
        savesStatus(sync.gameIds),
        h('p.dimtext', `Saves go to ${cfg.repo}${cfg.public ? ', which is public' : ''}. They sync when you open Arcadia, at checkpoints, and when you leave a game.`),
        h('div.row', h('button', { disabled: sync.state === 'busy', async onclick() { await sync.run(); onSynced() } }, 'Sync now'),
          h('button.quiet', { async onclick() {
            if (await ask('Stop syncing on this device?', 'Your saves stay here and on GitHub. The access key is removed from this device.', [{ label: 'Cancel' }, { label: 'Stop syncing', value: true, danger: true }])) { sync.disconnect(); draw() }
          } }, 'Stop syncing')))
      if (had) { const again = [...box.querySelectorAll('button')].find(b => b.textContent === had && !b.disabled); if (again) again.focus() }
      return
    }
    if (box.querySelector('form')) return // keep what's being typed
    const repo = h('input', { type: 'text', placeholder: 'yourname/arcadia-saves', autocomplete: 'off', autocapitalize: 'off', spellcheck: false })
    const key = h('input', { type: 'password', autocomplete: 'off', placeholder: 'github_pat_…' })
    const error = h('p.error', { role: 'alert' }), go = h('button.primary', { type: 'submit' }, 'Connect')
    box.replaceChildren(h('p.lead', 'Sync is off'),
      h('p', 'You don’t need this to play. Every game already saves on this device by itself.'),
      h('p', 'It’s for carrying on from one device to another, and it needs a free GitHub account of your own. Connect a repo once on each device, and every checkpoint goes there too.'),
      h('ol', h('li', link(NEW_REPO, 'Create a repo for saves'), ', once for all devices. Private is best: in a public one, anyone can see your saves.'),
        h('li', link(NEW_KEY, 'Create an access key'), '. Under Repository access choose “Only select repositories” and pick that repo. Contents should already say “Read and write”.'),
        h('li', 'Paste both here.')),
      h('form', { onsubmit(e) {
        e.preventDefault(); error.textContent = ''; go.disabled = true; go.textContent = 'Connecting…'
        sync.connect(repo.value, key.value).then(ok => {
          if (!ok) throw new Error(sync.error || 'Connected, but the first sync did not finish. It will try again.')
          key.value = ''; toast('Connected. Your saves are syncing.'); onSynced()
        }).catch(x => { error.textContent = x.message }).finally(() => { go.disabled = false; go.textContent = 'Connect'; if (sync.config) { box.replaceChildren(); draw() } })
      } }, field('Saves repo', repo), field('Access key', key), error, h('div.row', go)),
      h('p.dimtext', 'The key is stored only on this device. Anyone who can unlock this device could use it, so limit it to the saves repo.'))
  }
  const off = sync.onChange(() => draw())
  const clock = setInterval(draw, 20000) // keeps “5 minutes ago” true
  draw(); setTimeout(() => { box.dataset.on = 1 })
  return box
}

export function openSettings({ openSyncMenu, games }) {
  openLayer(close => {
    const qnote = h('p.dimtext', QUALITY_NOTE[settings.quality])
    const offlineBox = h('p')
    const showOffline = () => { const [a, b] = offlineText(); offlineBox.replaceChildren(h('b', a + '. '), b) }
    showOffline(); onOffline(showOffline)
    const name = h('input', { type: 'text', maxLength: 24, value: device.name, onchange() { renameDevice(this.value); this.value = device.name } })
    return panel('Settings', close,
      h('section', h('h3', 'Picture'),
        segmented('Picture quality', settings.quality, [['saver', 'Battery saver'], ['balanced', 'Balanced'], ['max', 'Max']], id => { setSetting('quality', id); qnote.textContent = QUALITY_NOTE[id] }), qnote,
        field('Reduce flashes and shaking', check('reducedMotion', reducedMotion())), field('Show frame rate', check('showFps'))),
      h('section', h('h3', 'Sound'), field('Music', slider('music', 0, 1, 0.05)), field('Effects', slider('sfx', 0, 1, 0.05, () => audio.play('coin'))), field('Mute everything', check('muted'))),
      h('section', h('h3', 'Touch controls'), field('Button size', slider('touchScale', 0.75, 1.4, 0.05)), field('Button visibility', slider('touchOpacity', 0.15, 1, 0.05)), field('Swap left and right', check('touchSwap')), field('Vibration', check('haptics'), h('p.dimtext', 'iPhone browsers don’t allow vibration from a page.'))),
      openSyncMenu ? h('section', h('h3', 'Saves'), h('div.row', h('button', { onclick: openSyncMenu }, 'Sync between devices'))) : null,
      h('section', h('h3', 'This device'), field('Name shown on saves', name), offlineBox, h('div.row', h('button', { onclick: () => openOffline(games) }, 'Offline and storage')),
        storageWorks() ? null : h('p.error', 'This browser window can’t keep saves. Leave private browsing, or export your save before you close it.')),
      h('section', h('h3', 'About'), h('div.row', h('button', { onclick: openChanges }, 'What’s changed')), h('p.dimtext', 'Every game, character, city and sound here is original. Set in the B612 typeface (SIL Open Font License). 3D by three.js (MIT License).')))
  }, { className: 'dim' })
}
