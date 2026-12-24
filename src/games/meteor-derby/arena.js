// The shape of the arena, as plain maths: a hall with every edge rounded so cars can drive up the walls,
// and a goal box let into each end. No drawing here, so tests can run it without a browser.
export const ARENA = { hx: 48, hy: 10, hz: 32, r: 7, goalW: 9.5, goalH: 7, goalD: 7 }
export const BALL_R = 1.9
const { hx, hy, hz, r, goalW, goalH, goalD } = ARENA
const bx = hx - r, by = hy - r, bz = hz - r

/**
 * Fills `out` with the room around a point: `d` is the distance to the nearest surface (below zero outside the arena)
 * and (nx, ny, nz) points away from that surface, into the arena.
 * Inside the goal mouths the floor runs flat through the curved foot of the end wall.
 */
export function surface(x, y, z, out) {
  const px = Math.abs(x), pz = Math.abs(z), qx = px - bx, qy = Math.abs(y - hy) - by, qz = pz - bz
  const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0, oz = qz > 0 ? qz : 0
  const len = Math.hypot(ox, oy, oz)
  const sx = x < 0 ? 1 : -1, sy = y < hy ? 1 : -1, sz = z < 0 ? 1 : -1
  let d, nx = 0, ny = 0, nz = 0
  if (len > 1e-9) { d = r - len; nx = sx * ox / len; ny = sy * oy / len; nz = sz * oz / len }
  else if (qy >= qx && qy >= qz) { d = r - qy; ny = sy }
  else if (qx >= qz) { d = r - qx; nx = sx }
  else { d = r - qz; nz = sz }
  if (px > bx && pz < goalW + 4 && y < goalH + 4) {
    let g = y, gx = 0, gy = 1, gz = 0
    if (goalH - y < g) { g = goalH - y; gy = -1 }
    if (goalW - pz < g) { g = goalW - pz; gy = 0; gz = sz }
    if (hx + goalD - px < g) { g = hx + goalD - px; gy = 0; gz = 0; gx = sx }
    if (g > d) { d = g; nx = gx; ny = gy; nz = gz }
  }
  out.d = d; out.nx = nx; out.ny = ny; out.nz = nz
  return out
}

/** Which team scores if the ball is here: 0 scores at the +x end, 1 at the -x end, -1 for no goal. */
export const goalFor = (x, radius = BALL_R) => Math.abs(x) > hx + radius * 0.7 ? (x > 0 ? 0 : 1) : -1

/** Height of the floor's curve where it sweeps up to the end wall, for drawing the notch beside the goal. */
export const footCurve = dx => dx <= 0 ? 0 : r - Math.sqrt(Math.max(0, r * r - dx * dx))
