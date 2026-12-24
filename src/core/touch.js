import { settings } from './settings.js'

const SIZE = { l: 92, m: 72, s: 58 }
// Thumb arc measured from the bottom corner, in px at scale 1: [distance from side, distance from bottom].
const ARC = [[18, 20], [122, 14], [96, 102], [14, 126], [196, 24], [174, 108]]

// A phone doesn't always say when a finger lifts: a system swipe, a rebuilt button or a busy moment can swallow the event.
// Every touch event does list all the fingers on the glass, though, so that list decides who is still holding on.
const holds = new Set()
const recount = e => { for (const h of [...holds]) h.recount(e.touches) }
for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) window.addEventListener(type, recount, { capture: true, passive: true })

/**
 * Follows the fingers on one control. The oldest one steers, and the next takes over when it lifts.
 * steer(e): a new finger is in charge, or none when e is null. move(e): it moved.
 * adopt: also take a finger that was already down when the control appeared or was let go.
 */
function hold(el, { steer, move, adopt }) {
  let fingers = []
  const keep = test => {
    const first = fingers[0]
    fingers = fingers.filter(test)
    if (fingers[0] !== first) steer(fingers[0] ? fingers[0].e : null)
  }
  const add = e => {
    try { el.setPointerCapture(e.pointerId) } catch (_) {}
    fingers.push({ id: e.pointerId, touch: null, e, at: performance.now() })
    if (fingers.length === 1) steer(e)
  }
  el.addEventListener('pointerdown', e => { e.preventDefault(); keep(f => f.id !== e.pointerId); add(e) })
  el.addEventListener('pointermove', e => {
    const f = fingers.find(f => f.id === e.pointerId)
    if (f) { f.e = e; if (f === fingers[0] && move) move(e) } else if (adopt && e.pointerType === 'touch' && adopt()) add(e)
  })
  const up = e => keep(f => f.id !== e.pointerId)
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
  // Pointers and touches are numbered separately, so they are paired by where they landed.
  el.addEventListener('touchstart', e => {
    for (const t of e.changedTouches) {
      const f = fingers.find(f => f.touch === null && Math.hypot(f.e.clientX - t.clientX, f.e.clientY - t.clientY) < 3)
      if (f) f.touch = t.identifier
    }
    // If the element touched is replaced meanwhile, only that element hears the end.
    for (const type of ['touchend', 'touchcancel']) e.target.addEventListener(type, recount)
  }, { passive: true })
  const h = {
    el,
    recount(touches) {
      const now = performance.now(), ids = [...touches].map(t => t.identifier)
      keep(f => f.e.pointerType !== 'touch' || (f.touch !== null ? ids.includes(f.touch) : ids.length > 0 || now - f.at < 100))
    },
    release: () => keep(() => false),
    again() { if (fingers[0] && move) move(fingers[0].e) },
  }
  holds.add(h)
  return h
}

/** On-screen stick or slider plus buttons, built from a control set's `touch` spec. */
export class TouchControls {
  constructor(root, input) {
    this.root = root
    this.input = input
    this.holds = []
    this.built = ''
  }

  /** Lets go of everything, as if all fingers had lifted. */
  release() { for (const h of this.holds) h.release() }

  destroy() { this.release(); for (const h of this.holds) holds.delete(h); this.holds = [] }

  build(spec) {
    // The same controls again: keep them, so a thumb already on the stick goes on steering.
    const key = JSON.stringify([spec, settings.touchOpacity, settings.touchScale, settings.touchSwap, spec && spec.seats ? innerWidth : 0])
    if (key === this.built) { for (const h of this.holds) if (h.stick) h.again(); else h.release(); return }
    this.built = key
    this.destroy()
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
    let on = false
    this.holds.push(hold(el, { steer: e => {
      if (!!e === on) return
      on = !!e; el.classList.toggle('on', on); this.input.touchPress(b.action, on)
      if (on) this.input.rumble(0.4, 12)
    } }))
    this.into.append(el)
  }

  lookArea(axes, side) {
    const zone = document.createElement('div')
    zone.className = 'tzone look ' + side
    let x = 0, y = 0
    this.holds.push(hold(zone, {
      steer: e => { if (e) { x = e.clientX; y = e.clientY } },
      move: e => { this.input.addLook(axes, e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY },
      adopt: () => this.input.active,
    }))
    this.into.append(zone)
  }

  stick(spec, side) {
    // The whole lower corner is live and the stick appears under the thumb, so nobody has to aim for it.
    const zone = document.createElement('div')
    zone.className = 'tzone ' + side
    const base = document.createElement('div'); base.className = 'tstick ' + spec.type
    const knob = document.createElement('i'); base.append(knob); zone.append(base)
    let ox = 0, oy = 0
    const turn = this.turned ? -1 : 1 // the far player's left is our right
    const reach = () => 52 * settings.touchScale
    const move = e => {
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
    const letGo = () => {
      if (spec.x) this.input.touchAxes[spec.x] = 0
      if (spec.y) this.input.touchAxes[spec.y] = 0
      base.classList.remove('on'); base.style.left = base.style.top = ''; knob.style.transform = ''
    }
    const steer = e => {
      if (!e) return letGo()
      ox = e.clientX; oy = e.clientY
      const box = zone.getBoundingClientRect()
      base.style.left = (turn > 0 ? ox - box.left : box.right - ox) + 'px'; base.style.top = (turn > 0 ? oy - box.top : box.bottom - oy) + 'px'
      base.classList.add('on'); move(e)
    }
    this.holds.push(Object.assign(hold(zone, { steer, move, adopt: () => this.input.active }), { stick: true }))
    this.into.append(zone)
  }
}
