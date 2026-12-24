import { audio } from '../core/audio.js'
import { TouchControls } from '../core/touch.js'
import { QualityGovernor, measureView, publicSettings } from '../core/quality.js'
import { Difficulty } from '../core/difficulty.js'
import { settings, difficultyFor, onSetting } from '../core/settings.js'
import { writeSave, getSave, StorageFull } from '../core/saves.js'
import { h, toast } from './dom.js'
import { versionLine } from './version.js'

const STEP = 1 / 60

/** One running game: canvas, frame loop, autosave. Nothing of it survives destroy(). */
export class Session {
  /** save: a save record to continue from, or null for a new game. */
  constructor(game, info, { save, input, onPause, onExit, onCrash }) {
    Object.assign(this, { game, info, input, onPause, onExit, onCrash })
    this.difficulty = new Difficulty(difficultyFor(game.id))
    let data = save ? structuredClone(save.data) : game.newSave()
    const version = save ? save.saveVersion : game.saveVersion
    if (version > (game.saveVersion || 1)) throw new Error('This save is from a newer version. Update the games on this device first.')
    if (save && version < (game.saveVersion || 1) && game.migrate) data = game.migrate(data, version)
    this.saveApi = { data, commit: () => this.commit() }
    this.lastJson = JSON.stringify(data); this.savedStep = this.difficulty.step
    this.name = save ? save.name : ''
    this.playSeconds = save ? save.playSeconds : 0
    this.running = false
    this.raf = 0
  }

  async start() {
    const stage = document.getElementById('stage')
    this.canvas = h('canvas')
    this.ui = h('div.gameui')
    this.touchRoot = h('div.touch')
    this.pauseButton = h('button.pausebtn', { 'aria-label': 'Pause', tabIndex: -1, onclick: () => this.onPause() }, h('i'), h('i'))
    this.fpsEl = h('div.fps', { hidden: !settings.showFps })
    this.versionEl = versionLine()
    stage.replaceChildren(this.canvas, this.ui, this.touchRoot, this.pauseButton, this.fpsEl, this.versionEl)
    this.touch = new TouchControls(this.touchRoot, this.input)

    this.governor = new QualityGovernor(q => this.applyQuality(q))
    this.view = measureView(this.governor.current)
    const self = this
    this.ctx = {
      canvas: this.canvas, ui: this.ui, input: this.input, audio, save: this.saveApi, difficulty: this.difficulty,
      get view() { return self.view }, get quality() { return self.governor.current }, get settings() { return publicSettings() },
      setControls: n => this.setControls(n), toast, requestPause: () => this.onPause(), exit: () => this.onExit(),
    }
    this.canvas.addEventListener('webglcontextlost', e => {
      if (this.dead) return
      e.preventDefault(); this.crash(new Error('The device took back graphics memory.'))
    })
    this.setControls(this.game.controls.start)
    const instance = await this.game.create(this.ctx)
    if (this.dead) { instance.destroy(); return false }
    this.instance = instance
    instance.resize(this.view)
    this.onResize = () => { this.view = measureView(this.governor.current); instance.resize(this.view); this.governor.restartWindow(); this.checkOrientation() }
    window.addEventListener('resize', this.onResize)
    this.offSetting = onSetting(k => {
      if (k === 'quality') { this.governor.reset(); this.applyQuality(this.governor.current) }
      if (k.startsWith('touch')) this.setControls(this.controlsName)
      if (k === 'showFps') this.fpsEl.hidden = !settings.showFps
    })
    this.checkOrientation()
    return true
  }

  setControls(name) {
    this.controlsName = name
    const set = this.game.controls.sets[name]
    if (!set) throw new Error(`No control set "${name}"`)
    this.input.use(set)
    this.touch.build(set.touch)
    this.pauseButton.classList.toggle('at-side', set.pause === 'side')
    document.getElementById('stage').classList.toggle('menus', !!set.ui) // leaves room for the version line
    this.versionEl.hidden = !set.ui // in a game's menus, not over the play
  }

  applyQuality(q) {
    if (!this.instance) return
    this.view = measureView(q)
    this.instance.setQuality(q)
    this.instance.resize(this.view)
  }

  /** Most games are played sideways. On a phone held the wrong way, wait. */
  checkOrientation() {
    const want = this.info.orientation || 'landscape'
    const phone = Math.min(this.view.w, this.view.h) < 600 && matchMedia('(pointer: coarse)').matches
    this.held = phone && want !== 'any' && this.view.portrait !== (want === 'portrait')
    if (this.held) document.getElementById('stage').dataset.turn = want === 'portrait' ? 'Hold your phone upright to play' : 'Turn your phone sideways to play'
    else delete document.getElementById('stage').dataset.turn
    if (this.held) this.stopLoop(); else if (this.running) this.startLoop()
  }

  /** Takes up a difficulty chosen on the pause screen. */
  applyDifficulty() { const step = difficultyFor(this.game.id); if (step !== this.difficulty.step) this.difficulty.set(step) }

  resume() {
    this.applyDifficulty()
    this.running = true
    this.touch.release(); this.input.clear(); this.input.active = true
    audio.resume()
    if (this.instance.resume) this.instance.resume()
    if (!this.held) this.startLoop()
  }

  startLoop() {
    if (this.raf || this.dead) return
    this.last = this.drawn = performance.now()
    this.acc = 0
    this.governor.restartWindow()
    this.raf = requestAnimationFrame(t => this.frame(t))
  }
  stopLoop() { cancelAnimationFrame(this.raf); this.raf = 0 }

  frame(now) {
    this.raf = requestAnimationFrame(t => this.frame(t))
    const minGap = 1000 / this.governor.current.fps - 3
    const interval = now - this.drawn
    if (interval < minGap) return // 120 Hz screens and battery saver skip frames
    this.drawn = now
    try {
      this.input.pollPads()
      if (!this.raf) return // the controller just paused us
      const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000))
      this.last = now
      this.acc += dt
      while (this.acc >= STEP) { this.acc -= STEP; this.step() ; if (!this.raf) return }
      this.instance.render(this.acc / STEP, dt)
    } catch (e) { this.crash(e); return }
    this.governor.frame(interval)
    if (settings.showFps) this.countFps(now)
  }

  step() { this.input.sample(); this.instance.update(STEP); this.playSeconds += STEP }

  countFps(now) {
    this.frames = (this.frames || 0) + 1
    if (now - (this.fpsAt || 0) < 500) return
    this.fpsEl.textContent = `${Math.round(this.frames * 1000 / (now - this.fpsAt))} fps, detail ${this.governor.level}, ${this.view.dpr.toFixed(1)}x`
    this.frames = 0; this.fpsAt = now
  }

  pause() {
    if (!this.running) return
    this.running = false
    this.stopLoop()
    this.input.active = false; this.touch.release(); this.input.clear()
    if (this.instance.pause) this.instance.pause()
    this.save()
    audio.suspend()
  }

  fields() {
    const data = this.saveApi.data
    let summary = ''
    try { summary = String(this.game.describe(data)) } catch (e) { console.error(e) }
    return { data: structuredClone(data), summary, difficulty: this.difficulty.id, step: this.difficulty.step, name: this.name, playSeconds: Math.round(this.playSeconds), saveVersion: this.game.saveVersion || 1 }
  }

  save() {
    if (!this.instance) return
    if (this.instance.beforeSave) this.instance.beforeSave()
    this.commit()
  }

  commit() {
    const json = JSON.stringify(this.saveApi.data)
    if (json === this.lastJson && this.difficulty.step === this.savedStep) return
    try { writeSave(this.game.id, 'auto', { ...this.fields(), name: '' }); this.lastJson = json; this.savedStep = this.difficulty.step } catch (e) {
      if (!(e instanceof StorageFull)) throw e
      if (!this.warnedFull) { this.warnedFull = true; toast(e.message) }
    }
  }

  saveToSlot(slot) {
    if (this.instance.beforeSave) this.instance.beforeSave()
    this.commit()
    const old = getSave(this.game.id, slot)
    this.name = old ? old.name : ''
    return writeSave(this.game.id, slot, this.fields())
  }

  crash(e) {
    console.error(e)
    this.stopLoop()
    // Don't call back into a game that just failed. Its last checkpoint is already stored.
    this.onCrash(e)
  }

  destroy() {
    if (this.dead) return
    this.dead = true
    this.running = false
    this.stopLoop()
    if (this.touch) this.touch.destroy()
    this.input.active = false; this.input.use(null)
    audio.song(null)
    window.removeEventListener('resize', this.onResize)
    if (this.offSetting) this.offSetting()
    delete document.getElementById('stage').dataset.turn
    try { if (this.instance) this.instance.destroy() } catch (e) { console.error(e) }
    // iOS allows few live WebGL contexts and frees them late, so give this one back now.
    const gl = this.canvas && (this.canvas.getContext('webgl2') || this.canvas.getContext('webgl'))
    const ext = gl && gl.getExtension('WEBGL_lose_context')
    if (ext && !gl.isContextLost()) ext.loseContext()
    if (this.canvas) this.canvas.width = this.canvas.height = 1
    document.getElementById('stage').replaceChildren()
    this.instance = this.ctx = null
  }
}
