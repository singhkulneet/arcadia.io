export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt))
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
export const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz)
export function rng(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const pick = (list, r = Math.random) => list[Math.floor(r() * list.length)]
