import { read, write, remove } from './store.js'
import { device } from './settings.js'
import * as S from './saves.js'
import { profile, absorbProfile, profileText } from './profile.js'

/*
 * Saves live in a private GitHub repo as saves/<game>/<slot>.json, through GitHub's REST API.
 * Each file is written with the sha it replaces, so GitHub refuses a write that would hide another device's save.
 */
const API = 'https://api.github.com'
const fail = (message, code) => Object.assign(new Error(message), { code })
const toB64 = text => { let s = ''; for (const b of new TextEncoder().encode(text)) s += String.fromCharCode(b); return btoa(s) }

export class Sync {
  constructor(gameIds) {
    this.gameIds = gameIds
    this.state = 'idle'      // idle | busy | ok | offline | error
    this.error = ''
    this.lastOk = read('lastSync', 0)
    this.activeGame = null   // its autosave is in use, so newer versions wait until the player leaves it
    this.running = null
    this.listeners = new Set()
    this.timer = 0
    this.lastPush = 0
  }

  get config() { return read('github') }
  onChange(f) { this.listeners.add(f); return () => this.listeners.delete(f) }
  set(state, error = '') { this.state = state; this.error = error; this.listeners.forEach(f => f(this)) }

  async api(path, { method = 'GET', body, raw, config = this.config, keepalive } = {}) {
    let res
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000)
    try {
      res = await fetch(API + path, {
        method, cache: 'no-store', keepalive, signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', Authorization: `Bearer ${config.token}`, 'X-GitHub-Api-Version': '2022-11-28' },
        body: body && JSON.stringify(body),
      })
      if (res.ok) return raw ? await res.text() : await res.json()
    } catch (e) {
      throw fail("Can't reach GitHub right now.", 'offline')
    } finally { clearTimeout(timer) }
    if (res.status === 401) throw fail('GitHub no longer accepts the access key. It may have expired.', 'auth')
    if (res.status === 403 || res.status === 429) throw fail('GitHub refused. The key may lack access to this repo, or there were too many requests.', 'denied')
    throw fail(`GitHub answered with error ${res.status}.`, res.status)
  }

  /** Checks the repo and key, then stores them on this device only. */
  async connect(repoText, token) {
    const m = /^(?:https:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(repoText.trim())
    if (!m) throw fail('Enter the repo as owner/name, such as yourname/arcadia-saves.')
    token = token.trim()
    if (!/^[\w-]{20,}$/.test(token)) throw fail("That doesn't look like a GitHub access key.")
    const config = { repo: `${m[1]}/${m[2]}`, token }
    let info
    try { info = await this.api(`/repos/${config.repo}`, { config }) } catch (e) {
      if (e.code === 404) throw fail("GitHub can't find that repo with this key. Check the name, and that the key includes this repo.")
      if (e.code === 'auth') throw fail('GitHub does not accept that key.')
      throw e
    }
    // Every save is a commit, and commits to a website's repo rebuild the site and clash with code changes.
    if (info.has_pages) throw fail('That repo hosts a website. Use a separate repo for saves, so saving never touches the site.')
    if (info.permissions && !info.permissions.push) throw fail('That key can read the repo but not write to it. Give it "Contents: Read and write".')
    const old = this.config
    if (!old || old.repo !== config.repo) this.forgetBases()
    config.branch = info.default_branch || 'main'
    config.public = !info.private
    write('github', config)
    return this.run()
  }

  forgetBases() { remove('profileSync'); for (const g of this.gameIds) for (const s of S.SLOTS) { S.setBase(g, s, null); S.setConflict(g, s, null) } }
  disconnect() { remove('github'); this.forgetBases(); this.set('idle') }

  /** Sync a moment after a checkpoint. Several in a row, such as trying paint colours, share one commit. */
  schedule() {
    if (!this.config || this.timer) return
    const wait = Math.max(2000, 15000 - (Date.now() - this.lastPush))
    this.timer = setTimeout(() => { this.timer = 0; this.run() }, wait)
  }

  /** One pass over every slot. Calls made while one is running share it, plus one more pass after. */
  run() {
    if (!this.config) return Promise.resolve(false)
    if (this.running) {
      if (!this.queued) this.queued = this.running.then(() => { this.queued = null; return this.run() })
      return this.queued
    }
    clearTimeout(this.timer); this.timer = 0
    if (navigator.onLine === false) { this.set('offline'); return Promise.resolve(false) }
    this.running = this.pass().then(() => {
      this.lastOk = this.lastPush = Date.now()
      write('lastSync', this.lastOk)
      this.set('ok'); return true
    }, e => {
      if (e.code === 'offline') this.set('offline'); else this.set('error', e.message)
      return false
    }).finally(() => { this.running = null })
    return this.running
  }

  async listRemote(config) {
    try {
      const t = await this.api(`/repos/${config.repo}/git/trees/${encodeURIComponent(config.branch)}?recursive=1`)
      return new Map(t.tree.filter(x => x.type === 'blob').map(x => [x.path, x.sha]))
    } catch (e) {
      if (e.code === 409 || e.code === 404) { // an empty repo has no tree yet; make sure it's that and not lost access
        await this.api(`/repos/${config.repo}`)
        return new Map()
      }
      throw e
    }
  }

  async pass() {
    this.set('busy')
    const config = this.config
    const remote = await this.listRemote(config)
    let firstError = null
    for (const game of this.gameIds) for (const slot of S.SLOTS) {
      try { await this.syncSlot(config, game, slot, remote.get(`saves/${game}/${slot}.json`)) } catch (e) {
        if (['offline', 'auth', 'denied'].includes(e.code)) throw e
        firstError = firstError || e // one damaged save must not stop the others
      }
    }
    await this.syncProfile(config, remote.get('saves/profile.json'))
    if (firstError) throw firstError
  }

  async syncSlot(config, game, slot, sha) {
    const local = S.getRaw(game, slot), base = S.getBase(game, slot)
    const remoteChanged = !!sha && (!base || base.sha !== sha)
    if (!remoteChanged) {
      const pending = S.conflicts()[`${game}/${slot}`]
      if (pending) return
      if (local && (!base || base.rev !== local.rev || !sha)) await this.push(config, local, sha)
      return
    }
    const text = await this.api(`/repos/${config.repo}/git/blobs/${sha}`, { raw: true })
    let parsed
    try { parsed = JSON.parse(text) } catch (e) { throw fail(`The synced save ${game}/${slot} is damaged. The save on this device is untouched.`) }
    const theirs = S.validate(parsed, this.gameIds)
    if (theirs.game !== game || theirs.slot !== slot) throw fail(`The synced save ${game}/${slot} is damaged. The save on this device is untouched.`)

    // Read again: the game may have saved while we waited for the network.
    const mine = S.getRaw(game, slot)
    const inUse = this.activeGame === game && slot === 'auto'
    if (mine && mine.rev === theirs.rev) { S.setBase(game, slot, { rev: theirs.rev, sha }); S.setConflict(game, slot, null); return }
    if (mine && (mine.ancestors || []).includes(theirs.rev)) { S.setConflict(game, slot, null); return this.push(config, mine, sha) }
    if (inUse) return
    const settled = !mine || (theirs.ancestors || []).includes(mine.rev) || (mine.deleted && theirs.deleted) || (!mine.deleted && !theirs.deleted && S.sameData(mine, theirs))
    if (settled) {
      S.putRaw(theirs)
      S.setBase(game, slot, { rev: theirs.rev, sha })
      S.setConflict(game, slot, null)
      return
    }
    if (mine.deleted) { // deleted here, played there: keep the progress
      S.putRaw(theirs); S.setBase(game, slot, { rev: theirs.rev, sha }); return
    }
    if (theirs.deleted) { // the reverse
      const next = { ...mine, ancestors: [...(mine.ancestors || []), theirs.rev].slice(-50) }
      S.putRaw(next); return this.push(config, next, sha)
    }
    S.setConflict(game, slot, { theirs, sha })
  }

  /** Achievements, bests and favorites always merge, so there is never anything to choose. */
  async syncProfile(config, sha) {
    const seen = read('profileSync')
    if (sha && (!seen || seen.sha !== sha)) {
      const theirs = await this.api(`/repos/${config.repo}/git/blobs/${sha}`, { raw: true })
      try { absorbProfile(JSON.parse(theirs)) } catch (e) { if (!(e instanceof SyntaxError)) throw e } // damaged: replace it
      if (theirs === profileText(profile)) { write('profileSync', { sha, text: theirs }); return }
    }
    const text = profileText(profile)
    if (sha && seen && seen.sha === sha && seen.text === text) return
    if (!sha && !Object.keys(profile.ach).length && !Object.keys(profile.best).length && !Object.keys(profile.fav).length) return
    const res = await this.api(`/repos/${config.repo}/contents/saves/profile.json`, {
      method: 'PUT', body: { message: `Progress from ${device.name}`, content: toB64(text), branch: config.branch, ...(sha ? { sha } : {}) },
    }).catch(e => { if (e.code === 409 || e.code === 422) { this.schedule(); return null } throw e })
    if (res) write('profileSync', { sha: res.content.sha, text })
  }

  async push(config, rec, sha) {
    const res = await this.api(`/repos/${config.repo}/contents/saves/${rec.game}/${rec.slot}.json`, {
      method: 'PUT',
      body: { message: `${rec.deleted ? 'Delete' : 'Save'} ${rec.game} ${rec.slot} from ${device.name}`, content: toB64(JSON.stringify(rec)), branch: config.branch, ...(sha ? { sha } : {}) },
    }).catch(e => {
      if (e.code === 409 || e.code === 422) { this.schedule(); return null } // someone else wrote first: the next pass sorts it out
      throw e
    })
    if (res) S.setBase(rec.game, rec.slot, { rev: rec.rev, sha: res.content.sha })
  }
}
