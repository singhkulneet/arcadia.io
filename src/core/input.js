import { settings } from './settings.js'

const PAD_BUTTONS = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 }
const PAD_AXES = { LX: 0, LY: 1, RX: 2, RY: 3 }
const KEY_NAMES = { ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', Space: 'Space', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Mouse0: 'Click', Mouse2: 'Right click' }
const dead = v => { const a = Math.abs(v); return a < 0.18 ? 0 : Math.sign(v) * Math.min(1, (a - 0.18) / 0.78) }
const clamp = v => Math.max(-1, Math.min(1, v))

const typing = e => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') }

/** Keyboard, controllers and on-screen controls behind named actions. */
export class Input {
  constructor() {
    this.keys = new Set()
    this.latched = new Set()    // keys tapped and released between two updates
    this.touchDown = new Map()  // action -> number of fingers on it
    this.touchLatched = new Set()
    this.touchAxes = {}
    this.now = {}; this.was = {}
    this.set = null
    this.active = false         // true while a game is running
    this.device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'
    this.onPause = () => {}
    this.onNav = () => {}       // menu movement: up down left right ok back
    this.padWas = {}
    this.touches = []           // fingers on the canvas, for sets with touches: true
    this.moved = {}             // look axis -> px since the last update
    this.looked = {}
    window.addEventListener('keydown', e => this.keyDown(e))
    window.addEventListener('keyup', e => this.keys.delete(e.code))
    window.addEventListener('blur', () => this.clear())
    window.addEventListener('pointerdown', e => {
      if (!this.active || !this.set || !this.set.touches || !e.target || e.target.tagName !== 'CANVAS') return
      e.preventDefault()
      this.touches.push({ id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, fresh: true, seen: false, up: false })
    })
    window.addEventListener('pointermove', e => { const t = this.touches.find(t => t.id === e.pointerId && !t.up); if (t) { t.x = e.clientX; t.y = e.clientY } })
    for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, e => { const t = this.touches.find(t => t.id === e.pointerId && !t.up); if (t) t.up = true })
    // No finger left on the glass: whatever still counts as down has lifted unseen.
    for (const type of ['touchend', 'touchcancel']) window.addEventListener(type, e => { if (!e.touches.length) for (const t of this.touches) t.up = true })
    window.addEventListener('mousemove', e => { if (this.locked && this.set) this.addLook(this.set.mouse, e.movementX, e.movementY) })
    window.addEventListener('mousedown', e => {
      if (!this.active || !this.set || !this.set.mouse || !e.target || e.target.tagName !== 'CANVAS') return
      this.setDevice('keys')
      if (!this.locked) return this.lock(e.target) // this click only captures the mouse
      this.latched.add('Mouse' + e.button); this.keys.add('Mouse' + e.button)
    })
    window.addEventListener('mouseup', e => this.keys.delete('Mouse' + e.button))
    // Escape releases a captured mouse without a key event, so treat the release as the pause key.
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked
      this.locked = !!document.pointerLockElement
      if (was && !this.locked && this.active && this.set && this.set.mouse) this.onPause()
    })
    window.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this.setDevice('touch') }, true)
  }

  lock(el) {
    if (!el.requestPointerLock) return
    const p = el.requestPointerLock()
    if (p && p.catch) p.catch(() => {}) // refused for a second after Escape; the next click tries again
  }

  addLook(axes, dx, dy) {
    if (!axes) return
    if (axes === true) axes = { x: 'lookX', y: 'lookY' }
    if (axes.x) this.moved[axes.x] = (this.moved[axes.x] || 0) + dx
    if (axes.y) this.moved[axes.y] = (this.moved[axes.y] || 0) + dy
  }

  setDevice(d) {
    if (this.device === d) return
    this.device = d
    document.documentElement.dataset.input = d
  }

  clear() {
    this.keys.clear(); this.latched.clear(); this.touchDown.clear(); this.touchLatched.clear(); this.touchAxes = {}
    this.now = {}; this.was = {}; this.moved = {}; this.looked = {}; this.touches = []
  }

  get uiMode() { return !this.active || !!(this.set && this.set.ui) }

  keyDown(e) {
    if (typing(e)) return
    this.setDevice('keys')
    if (e.metaKey || e.ctrlKey && !this.usesKey(e.code)) return
    if (e.code === 'Escape' || (e.code === 'KeyP' && this.active)) { if (!e.repeat) this.onPause(); e.preventDefault(); return }
    if (this.uiMode) {
      const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Backspace: 'back' }[e.code]
      if (dir) { this.onNav(dir); e.preventDefault() }
      if (!this.active) return
    }
    if (!e.repeat) { this.keys.add(e.code); this.latched.add(e.code) }
    if (this.usesKey(e.code)) e.preventDefault()
  }

  usesKey(code) {
    const s = this.set
    if (!s || !this.active) return false
    return Object.values(s.actions || {}).some(a => a.keys && a.keys.includes(code)) ||
      Object.values(s.axes || {}).some(a => (a.neg || []).includes(code) || (a.pos || []).includes(code))
  }

  use(set) {
    this.clear(); this.set = set
    if (this.locked && !(set && set.mouse)) document.exitPointerLock()
  }

  pads() {
    if (!navigator.getGamepads) return []
    return Array.from(navigator.getGamepads()).filter(p => p && p.connected)
  }

  padValue(pad, names) {
    let v = 0
    if (pad && names) for (const n of names) { const b = pad.buttons[PAD_BUTTONS[n]]; if (b) v = Math.max(v, b.value || (b.pressed ? 1 : 0)) }
    return v
  }

  /** Once per drawn frame: pause and menu movement from a controller. */
  pollPads() {
    const pads = this.pads()
    if (!pads.length) return
    const p = pads[0], edge = {}
    const now = {
      start: this.padValue(p, ['START']) > 0.5, ok: this.padValue(p, ['A']) > 0.5, back: this.padValue(p, ['B']) > 0.5,
      up: this.padValue(p, ['UP']) > 0.5 || p.axes[1] < -0.6, down: this.padValue(p, ['DOWN']) > 0.5 || p.axes[1] > 0.6,
      left: this.padValue(p, ['LEFT']) > 0.5 || p.axes[0] < -0.6, right: this.padValue(p, ['RIGHT']) > 0.5 || p.axes[0] > 0.6,
    }
    for (const k in now) edge[k] = now[k] && !this.padWas[k]
    this.padWas = now
    if (Object.values(edge).some(Boolean)) this.setDevice('pad')
    if (edge.start) this.onPause()
    if (this.uiMode) for (const k of ['up', 'down', 'left', 'right', 'ok', 'back']) if (edge[k]) this.onNav(k)
  }

  /** Once per fixed update, before the game's update. */
  sample() {
    this.was = this.now
    // Every finger is listed until one update has seen it with up: true, so neither a quick tap nor a release is missed.
    this.touches = this.touches.filter(t => !t.done)
    for (const t of this.touches) { t.fresh = !t.seen; t.seen = true; t.done = t.up }
    const now = {}, s = this.set
    if (s && s.actions) {
      const pads = this.pads()
      for (const name in s.actions) {
        const a = s.actions[name]
        let v = 0
        if (a.keys && a.keys.some(k => this.keys.has(k) || this.latched.has(k))) v = 1
        if (this.touchDown.get(name) || this.touchLatched.has(name)) v = 1
        const pv = Math.max(this.padValue(pads[0], a.pad), this.padValue(pads[1], a.pad2), this.padValue(pads[2], a.pad3), this.padValue(pads[3], a.pad4))
        if (pv > 0.12) { v = Math.max(v, pv); this.setDevice('pad') }
        now[name] = v
      }
    }
    this.latched.clear(); this.touchLatched.clear()
    this.looked = this.moved; this.moved = {}
    this.now = now
  }

  value(n) { return this.now[n] || 0 }
  down(n) { return (this.now[n] || 0) > 0.35 }
  pressed(n) { return (this.now[n] || 0) > 0.35 && !((this.was[n] || 0) > 0.35) }
  released(n) { return !((this.now[n] || 0) > 0.35) && (this.was[n] || 0) > 0.35 }

  axis(n) {
    const a = this.set && this.set.axes && this.set.axes[n]
    if (!a) return 0
    const has = k => this.keys.has(k)
    let v = ((a.pos || []).some(has) ? 1 : 0) - ((a.neg || []).some(has) ? 1 : 0)
    const pads = this.pads()
    ;[a.pad, a.pad2, a.pad3, a.pad4].forEach((name, i) => { if (name && pads[i]) v += dead(pads[i].axes[PAD_AXES[name]] || 0) })
    return clamp(v + (this.touchAxes[n] || 0) + (this.looked[n] || 0) / 14)
  }

  /** How many controllers are connected, up to 4. */
  get padCount() { return Math.min(4, this.pads().length) }

  /** Pixels a finger or the captured mouse moved for this look axis since the last update. Not limited, so flicks work. */
  look() { return { x: this.drag('lookX'), y: this.drag('lookY') } }
  drag(n) { return this.looked[n] || 0 }

  touchPress(name, on) {
    const n = (this.touchDown.get(name) || 0) + (on ? 1 : -1)
    this.touchDown.set(name, Math.max(0, n))
    if (on) this.touchLatched.add(name)
  }

  hint(name) {
    const a = this.set && this.set.actions && this.set.actions[name]
    if (!a) return ''
    if (this.device === 'pad' && a.pad) return a.pad[0]
    if (this.device === 'touch') return ''
    const k = a.keys && a.keys[0]
    return k ? KEY_NAMES[k] || k.replace(/^(Key|Digit|Numpad)/, '') : ''
  }

  rumble(strength = 0.5, ms = 80) {
    if (!settings.haptics) return
    if (this.device === 'pad') {
      const act = this.pads()[0] && this.pads()[0].vibrationActuator
      if (act && act.playEffect) act.playEffect('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.7 }).catch(() => {})
    } else if (this.device === 'touch' && navigator.vibrate) navigator.vibrate(ms * strength)
  }
}
