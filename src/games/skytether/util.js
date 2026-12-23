export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt)
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
export const dist2d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export function rng(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const v3 = (x = 0, y = 0, z = 0) => ({ x, y, z })
export const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z)
export const rgb = h => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]
