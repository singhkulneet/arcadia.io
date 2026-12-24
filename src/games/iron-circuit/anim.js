// Poses and how a model takes them. Angles are degrees in the side plane: 0 hangs down, 90 points at the opponent.
// p/s: hip and spine lean forward. tw: chest twist. h: head nod. a/b: lead and rear arm [shoulder, elbow bend, spread].
// l/r: lead and rear leg [hip, knee bend]. x: hips shift. rot: whole body tips forward. spin: turns on the spot.
import * as THREE from 'three'

const BASE = { x: 0, p: 6, s: 6, tw: 0, h: -6, a: [50, 85, 6], b: [20, 120, 8], l: [32, 36], r: [-20, 28], rot: 0, spin: 0 }
const pose = o => ({ ...BASE, ...o })

export const POSES = {
  guard: pose({}),
  guardWide: pose({ p: 10, a: [65, 55, 14], b: [30, 90, 16], l: [40, 45], r: [-30, 30] }),
  guardLight: pose({ p: 4, s: 2, a: [35, 100, 10], b: [8, 130, 12], l: [24, 24], r: [-14, 20] }),
  guardStaff: pose({ p: 8, a: [62, 40, 4], b: [30, 62, 10], l: [36, 40], r: [-24, 30] }),
  walkA: pose({ l: [40, 18], r: [-8, 56] }),
  walkB: pose({ l: [8, 62], r: [-26, 8] }),
  dash: pose({ p: 24, s: 14, a: [20, 100, 6], b: [-30, 70, 10], l: [64, 62], r: [-48, 26] }),
  backdash: pose({ p: -14, s: -6, a: [70, 70, 8], b: [50, 90, 10], l: [46, 20], r: [-8, 76] }),
  crouch: pose({ p: 18, s: 14, h: -20, a: [62, 100, 8], b: [34, 128, 10], l: [94, 118], r: [14, 108] }),
  jumpUp: pose({ p: 4, a: [100, 60, 14], b: [40, 100, 14], l: [78, 112], r: [28, 96] }),
  jumpFall: pose({ p: 8, a: [80, 40, 40], b: [-20, 60, 40], l: [46, 40], r: [-8, 50] }),
  block: pose({ p: -4, s: 6, h: 8, a: [74, 116, -6], b: [58, 128, -10], l: [30, 44], r: [-28, 36] }),
  blockLow: pose({ p: 10, s: 16, h: 0, a: [66, 116, -6], b: [50, 130, -10], l: [96, 122], r: [12, 110] }),
  hitHigh: pose({ p: -12, s: -20, h: -28, tw: 20, a: [20, 40, 30], b: [-30, 30, 30], l: [30, 24], r: [-18, 40] }),
  hitMid: pose({ x: -0.08, p: 16, s: 28, h: 14, tw: -14, a: [46, 40, 16], b: [10, 60, 20], l: [26, 40], r: [-30, 30] }),
  hitLow: pose({ p: 20, s: 20, h: 20, a: [60, 30, 20], b: [30, 40, 20], l: [62, 90], r: [-30, 36] }),
  airHit: pose({ rot: -38, p: -10, s: -16, h: -20, a: [140, 30, 30], b: [110, 40, 30], l: [60, 56], r: [24, 40] }),
  down: pose({ rot: -92, p: 0, s: 0, h: 10, a: [30, 10, 40], b: [16, 20, 46], l: [8, 8], r: [20, 34] }),
  getup: pose({ rot: -20, p: 34, s: 24, a: [30, 30, 20], b: [-10, 30, 20], l: [104, 130], r: [6, 118] }),
  win: pose({ p: -2, s: -4, h: -10, a: [170, 24, 14], b: [-14, 40, 22], l: [14, 6], r: [-16, 8] }),
  lose: pose({ p: 34, s: 30, h: 34, a: [30, 10, 10], b: [10, 16, 10], l: [88, 116], r: [-6, 104] }),
  intro: pose({ p: 0, s: -2, h: 0, a: [36, 64, 24], b: [-6, 60, 24], l: [18, 12], r: [-18, 12] }),

  jabW: pose({ tw: 10, a: [40, 122, 4], b: [24, 122, 8] }),
  jab: pose({ x: 0.1, p: 10, s: 8, tw: -20, a: [88, 4, -8], b: [14, 128, 8], l: [38, 40], r: [-24, 22] }),
  crossW: pose({ tw: 24, a: [66, 70, 8], b: [-12, 130, 10] }),
  cross: pose({ x: 0.18, p: 16, s: 14, tw: -38, a: [10, 118, 16], b: [92, 6, -10], l: [46, 52], r: [-34, 16] }),
  hookW: pose({ p: 14, s: 18, tw: 30, b: [-20, 100, 30], l: [62, 74], r: [-8, 62] }),
  upper: pose({ x: 0.2, p: -2, s: -12, tw: -32, h: -14, a: [14, 118, 18], b: [148, 46, -6], l: [30, 18], r: [-28, 10] }),
  kickW: pose({ x: -0.04, p: -6, s: -4, tw: 20, a: [56, 80, 24], b: [0, 80, 30], l: [86, 112], r: [-10, 16] }),
  kick: pose({ x: 0.1, p: -24, s: -12, tw: -16, h: 14, a: [30, 60, 40], b: [-36, 50, 40], l: [104, 4], r: [-14, 16] }),
  highKickW: pose({ p: -10, tw: 30, r: [70, 118], l: [8, 18], a: [60, 70, 30], b: [10, 70, 30] }),
  highKick: pose({ p: -34, s: -14, tw: -36, h: 20, a: [20, 50, 44], b: [-50, 40, 40], r: [134, 8], l: [-6, 14] }),
  sweepW: pose({ p: 24, s: 16, tw: 34, a: [30, 50, 20], b: [-30, 50, 30], l: [100, 128], r: [0, 108] }),
  sweep: pose({ x: -0.05, p: 6, s: 30, tw: -30, a: [20, 20, 40], b: [-46, 10, 40], l: [96, 4], r: [30, 138] }),
  launchW: pose({ p: 26, s: 24, b: [-30, 80, 14], l: [94, 112], r: [2, 92] }),
  launch: pose({ x: 0.1, p: -6, s: -18, h: -24, a: [20, 110, 20], b: [164, 26, -4], l: [18, 8], r: [-22, 6] }),
  axeW: pose({ p: -22, s: -10, r: [152, 14], l: [-4, 14], a: [70, 60, 36], b: [20, 60, 36] }),
  axe: pose({ x: 0.16, p: 8, s: 12, r: [58, 6], l: [-10, 30], a: [30, 70, 30], b: [-30, 50, 30] }),
  airPunchW: pose({ a: [60, 100, 10], b: [-20, 120, 14], l: [74, 110], r: [24, 90] }),
  airPunch: pose({ p: 16, s: 10, tw: -24, a: [30, 100, 14], b: [66, 6, -6], l: [80, 108], r: [10, 74] }),
  airKickW: pose({ p: -6, l: [90, 130], r: [40, 110], a: [90, 50, 30], b: [20, 60, 30] }),
  airKick: pose({ rot: -8, p: -14, s: -6, l: [78, 4], r: [30, 126], a: [110, 30, 40], b: [-30, 40, 40] }),
  grabW: pose({ p: 12, a: [70, 50, 26], b: [50, 60, 30] }),
  grab: pose({ x: 0.2, p: 22, s: 14, a: [94, 18, -4], b: [86, 24, -6], l: [52, 52], r: [-30, 20] }),
  heave: pose({ p: -18, s: -18, tw: -20, h: -20, a: [156, 30, 6], b: [146, 36, 6], l: [30, 32], r: [-30, 26] }),
  castW: pose({ p: 4, s: 8, tw: 36, a: [20, 90, 8], b: [-24, 90, 8], l: [44, 52], r: [-28, 44] }),
  cast: pose({ x: 0.1, p: 14, s: 10, tw: -16, a: [90, 10, -12], b: [82, 16, -16], l: [56, 56], r: [-38, 20] }),
  skyW: pose({ p: 20, s: 22, h: 10, a: [30, 60, 20], b: [10, 60, 20], l: [92, 112], r: [2, 96] }),
  sky: pose({ p: -8, s: -16, h: -28, a: [172, 6, 14], b: [156, 14, 14], l: [20, 14], r: [-20, 14] }),
  stompW: pose({ p: -8, l: [110, 120], r: [-8, 8], a: [130, 40, 20], b: [100, 50, 20] }),
  stomp: pose({ p: 30, s: 24, h: -20, l: [74, 92], r: [-30, 60], a: [40, 20, 30], b: [30, 20, 30] }),
  rushW: pose({ p: 24, s: 16, tw: 28, a: [40, 110, 8], b: [-34, 100, 10], l: [68, 80], r: [-30, 60] }),
  rush: pose({ x: 0.22, p: 30, s: 14, tw: -34, h: -30, a: [-24, 80, 20], b: [94, 2, -10], l: [72, 62], r: [-52, 14] }),
  shoulder: pose({ x: 0.2, p: 34, s: 22, tw: 30, h: -40, a: [46, 118, -16], b: [-20, 100, 20], l: [66, 60], r: [-48, 20] }),
  spinKick: pose({ p: -16, s: -8, h: 8, a: [70, 30, 60], b: [20, 30, 60], l: [18, 10], r: [100, 0] }),
  riseKick: pose({ rot: -22, p: -16, s: -10, l: [156, 4], r: [6, 70], a: [30, 60, 40], b: [-40, 40, 40] }),
  diveKick: pose({ rot: 4, p: -20, l: [52, 0], r: [70, 124], a: [-30, 30, 40], b: [-60, 30, 40] }),
  dizzy: pose({ p: 8, s: 14, h: 26, a: [24, 30, 16], b: [6, 36, 16], l: [28, 46], r: [-18, 34] }),
  splat: pose({ rot: -10, p: -10, s: -14, h: -30, a: [100, 20, 70], b: [80, 20, 70], l: [30, 50], r: [-20, 60] }),
  parry: pose({ p: -2, s: 0, tw: -10, a: [100, 60, -10], b: [66, 120, -8], l: [34, 40], r: [-26, 30] }),
  talk: pose({ p: 0, s: 0, h: -4, a: [40, 70, 22], b: [-4, 30, 18], l: [16, 10], r: [-16, 10] }),
  counter: pose({ p: -8, s: -6, tw: 40, a: [96, 60, 20], b: [12, 134, 12], l: [34, 38], r: [-30, 46] }),
  spinStaff: pose({ p: 10, a: [96, 16, -8], b: [92, 20, -14], l: [44, 46], r: [-30, 30] }),
  thrown: pose({ rot: -60, p: -20, s: -20, a: [120, 50, 40], b: [60, 60, 40], l: [70, 90], r: [30, 80] }),
}

const KEYS = ['x', 'p', 's', 'tw', 'h', 'rot', 'spin']
const ARRS = ['a', 'b', 'l', 'r']
export const clonePose = p => ({ ...p, a: [...p.a], b: [...p.b], l: [...p.l], r: [...p.r] })

export function mixPose(out, from, to, t) {
  for (const k of KEYS) out[k] = from[k] + (to[k] - from[k]) * t
  for (const k of ARRS) for (let i = 0; i < from[k].length; i++) out[k][i] = from[k][i] + (to[k][i] - from[k][i]) * t
  return out
}

const D = Math.PI / 180
const v = new THREE.Vector3()
const PROBES = [['lF', 0.092], ['rF', 0.092], ['lK', 0.075], ['rK', 0.075], ['hips', 0.14], ['head', 0.06], ['chest', 0.14]]

/** Applies a pose. y is the height of the feet above the floor; on the floor the lowest part always touches it. */
export function applyPose(model, P, x, y, face, extra = {}) {
  const b = model.bones, g = model.group
  g.position.set(x, 0, extra.z || 0)
  g.rotation.set(0, (face > 0 ? -0.32 : Math.PI + 0.32) + P.spin * D, 0)
  const scale = model.scale || 1
  g.scale.setScalar(scale)
  b.root.position.set(0, 0, 0)
  b.hips.position.set(P.x, model.bindHips, 0)
  b.hips.rotation.set(0, 0, -(P.p + P.rot) * D)
  b.spine.rotation.set(0, P.tw * 0.4 * D, -P.s * 0.55 * D)
  b.chest.rotation.set(0, P.tw * 0.6 * D + (extra.breathe || 0) * 0.02, -(P.s * 0.45) * D + (extra.breathe || 0) * 0.015)
  b.head.rotation.set(0, -P.tw * 0.7 * D, (P.p + P.s) * 0.5 * D - P.h * D * 0.6)
  for (const k of ['a', 'b']) {
    const z = k === 'a' ? -1 : 1
    b[k + 'S'].rotation.set(-z * P[k][2] * D, 0, (P[k][0] + P.s * 0.5) * D)
    b[k + 'E'].rotation.set(0, 0, P[k][1] * D)
    b[k + 'H'].rotation.set(0, 0, extra.hand && k === 'b' ? extra.hand * D : 0)
  }
  for (const k of ['l', 'r']) {
    const hip = P[k][0] + P.p, knee = P[k][1]
    b[k + 'H'].rotation.set(0, 0, hip * D)
    b[k + 'K'].rotation.set(0, 0, -knee * D)
    // Keep the foot level while standing, pointed when the leg is raised.
    b[k + 'F'].rotation.set(0, 0, (knee - hip) * D * (Math.abs(hip) < 75 && !extra.air ? 1 : 0.35) + P.rot * D * 0.6)
  }
  g.updateMatrixWorld(true)
  let low = Infinity
  for (const [n, r] of PROBES) {
    v.setFromMatrixPosition(b[n].matrixWorld)
    low = Math.min(low, v.y - r * scale)
  }
  g.position.y = extra.air ? y + Math.max(0, -low - y) : -low
  g.updateMatrixWorld(true)
}

/** Ponytails, scarves and coat tails lag behind the body. */
export class Tail {
  constructor() { this.a = 0; this.va = 0; this.px = 0; this.py = 0 }
  update(model, x, y, face, dt, windy) {
    const vx = (x - this.px) / Math.max(dt, 1e-3) * face, vy = (y - this.py) / Math.max(dt, 1e-3)
    this.px = x; this.py = y
    const target = Math.max(-0.6, Math.min(1.7, 0.28 + vx * 0.22 - vy * 0.16 + Math.sin(windy * 5) * 0.09))
    this.va += ((target - this.a) * 90 - this.va * 9) * Math.min(dt, 0.033)
    this.a += this.va * Math.min(dt, 0.033)
    const { t1, t2, t3 } = model.bones
    t1.rotation.z = -this.a * 0.8
    t2.rotation.z = -this.a * 0.35 + Math.sin(windy * 7) * 0.08
    t3.rotation.z = -this.a * 0.3 + Math.sin(windy * 7 + 1.6) * 0.14
  }
}
