import { settings } from './settings.js'

const SIZE = { l: 92, m: 72, s: 58 }
// Thumb arc measured from the bottom corner, in px at scale 1: [distance from side, distance from bottom].
const ARC = [[18, 20], [122, 14], [96, 102], [14, 126], [196, 24], [174, 108]]

/** On-screen stick or slider plus buttons, built from a control set's `touch` spec. */
export class TouchControls {
  constructor(root, input) {
    this.root = root
    this.input = input
  }

  build(spec) {
    this.root.replaceChildren()
    this.root.style.setProperty('--to', settings.touchOpacity)
    this.root.style.setProperty('--ts', settings.touchScale)
    if (!spec) return
    if (!spec.seats) return this.side(this.root, spec, false, settings.touchSwap)
    // Two people on one screen: side by side, or at opposite ends with the far half turned to face its player.
    const ends = spec.facing === 'ends'
    spec.seats.slice(0, 2).forEach((seat, i) => {
      const half = document.createElement('div')
      half.className = `seat ${ends ? 'end' : 'half'}${i + 1}`
      this.root.append(half)
      const room = ends ? innerWidth : innerWidth / 2
      half.style.setProperty('--ts', settings.touchScale * Math.min(1, room / 400))
      this.side(half, seat, ends && i === 1, settings.touchSwap)
    })
  }

  side(into, spec, turned, swap) {
    this.into = into; this.turned = turned
    if (spec.left) this.stick(spec.left, swap ? 'right' : 'left')
    if (spec.look) this.lookArea(spec.look, swap ? 'left' : 'right') // before the buttons, so they sit on top
    ;(spec.right || []).forEach((b, i) => this.button(b, ARC[i % ARC.length], swap ? 'left' : 'right'))
  }

  button(b, [x, y], side) {
    const el = document.createElement('div')
    el.className = 'tbtn'
    el.textContent = b.label || b.action
    const size = SIZE[b.size] || SIZE.m
    el.style.cssText = `--d:${size}px;bottom:calc(var(--sb) + ${y}px * var(--ts));${side}:calc(var(--s${side[0]}) + ${x}px * var(--ts))`
    let id = null
    const up = e => { if (e.pointerId !== id) return; id = null; el.classList.remove('on'); this.input.touchPress(b.action, false) }
    el.addEventListener('pointerdown', e => {
      if (id !== null) return
      e.preventDefault(); id = e.pointerId
      try { el.setPointerCapture(id) } catch (_) {}
      el.classList.add('on'); this.input.touchPress(b.action, true); this.input.rumble(0.4, 12)
    })
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    this.into.append(el)
  }

  lookArea(axes, side) {
    const zone = document.createElement('div')
    zone.className = 'tzone look ' + side
    let id = null, x = 0, y = 0
    zone.addEventListener('pointerdown', e => {
      if (id !== null) return
      e.preventDefault(); id = e.pointerId; x = e.clientX; y = e.clientY
      try { zone.setPointerCapture(id) } catch (_) {}
    })
    zone.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return
      this.input.addLook(axes, e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY
    })
    const up = e => { if (e.pointerId === id) id = null }
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up)
    this.into.append(zone)
  }

  stick(spec, side) {
    // The whole lower corner is live and the stick appears under the thumb, so nobody has to aim for it.
    const zone = document.createElement('div')
    zone.className = 'tzone ' + side
    const base = document.createElement('div'); base.className = 'tstick ' + spec.type
    const knob = document.createElement('i'); base.append(knob); zone.append(base)
    let id = null, ox = 0, oy = 0
    const turn = this.turned ? -1 : 1 // the far player's left is our right
    const reach = () => 52 * settings.touchScale
    const move = e => {
      if (e.pointerId !== id) return
      const r = reach()
      let dx = turn * (e.clientX - ox) / r, dy = spec.type === 'stick' ? turn * (e.clientY - oy) / r : 0
      const len = Math.hypot(dx, dy)
      if (len > 1) { // drag the centre along, so reversing direction is instant
        ox += turn * (dx - dx / len) * r; oy += spec.type === 'stick' ? turn * (dy - dy / len) * r : 0
        dx /= len; dy /= len
      }
      const curve = v => Math.abs(v) < 0.08 ? 0 : v
      if (spec.x) this.input.touchAxes[spec.x] = curve(dx)
      if (spec.y) this.input.touchAxes[spec.y] = curve(dy)
      knob.style.transform = `translate(${dx * r}px, ${dy * r}px)`
    }
    const up = e => {
      if (e.pointerId !== id) return
      id = null
      if (spec.x) this.input.touchAxes[spec.x] = 0
      if (spec.y) this.input.touchAxes[spec.y] = 0
      base.classList.remove('on'); base.style.left = base.style.top = ''; knob.style.transform = ''
    }
    zone.addEventListener('pointerdown', e => {
      if (id !== null) return
      e.preventDefault(); id = e.pointerId
      try { zone.setPointerCapture(id) } catch (_) {}
      ox = e.clientX; oy = e.clientY
      const box = zone.getBoundingClientRect()
      base.style.left = (turn > 0 ? ox - box.left : box.right - ox) + 'px'; base.style.top = (turn > 0 ? oy - box.top : box.bottom - oy) + 'px'
      base.classList.add('on'); move(e)
    })
    zone.addEventListener('pointermove', move)
    zone.addEventListener('pointerup', up)
    zone.addEventListener('pointercancel', up)
    this.into.append(zone)
  }
}
