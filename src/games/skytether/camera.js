// A follow camera that swings round behind you on its own and yields to a thumb, mouse or stick.
import { clamp, damp, wrap, lerp } from './util.js'

export function createCamera(yaw) {
  return { yaw, pitch: 0.2, manual: 0, dist: 7, fov: 68, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, px: 0, py: 0, pz: 0, ptx: 0, pty: 0, ptz: 0, shake: 0, first: true }
}

export function updateCamera(cam, h, city, look, focus, dt, reduced) {
  cam.px = cam.x; cam.py = cam.y; cam.pz = cam.z; cam.ptx = cam.tx; cam.pty = cam.ty; cam.ptz = cam.tz
  cam.manual -= dt
  if (look.x || look.y) {
    cam.yaw -= look.x; cam.pitch = clamp(cam.pitch + look.y, -0.85, 1.2); cam.manual = 1.6
  }
  const speed = Math.hypot(h.vx, h.vz)
  if (focus) {
    // keep the fight on screen
    if (cam.manual <= 0) cam.yaw += wrap(Math.atan2(focus.x - h.x, focus.z - h.z) - cam.yaw) * damp(1.6, dt)
    if (cam.manual <= 0) cam.pitch += (0.3 - cam.pitch) * damp(1.5, dt)
  } else if (cam.manual <= 0) {
    const running = h.mode === 'wall' && Math.abs(h.wallRun) > 7
    // on a wall run the camera swings out over the street, so the wall does not fill the view
    if (running) cam.yaw += wrap(Math.atan2(h.vx - h.wallN.nx * 11, h.vz - h.wallN.nz * 11) - cam.yaw) * damp(3.5, dt)
    else if (speed > 4) cam.yaw += wrap(Math.atan2(h.vx, h.vz) - cam.yaw) * damp(clamp(speed / 14, 0.4, 2.2), dt)
    const want = running ? 0.14 : h.mode === 'wall' ? -0.55 : h.mode === 'perch' ? 0.4 : h.mode === 'ground' ? 0.2 : clamp(0.18 - h.vy * 0.012, -0.15, 0.75)
    cam.pitch += (want - cam.pitch) * damp(h.mode === 'wall' ? 3 : 1.6, dt)
  }
  const fast = Math.hypot(speed, h.vy)
  cam.dist = lerp(cam.dist, clamp(6 + fast * 0.085 + (focus ? 2.5 : 0), 6, 11), damp(3, dt))
  cam.fov = lerp(cam.fov, reduced ? 68 : clamp(66 + (fast - 14) * 0.6, 66, 86), damp(3, dt))
  const tx = h.x, ty = h.y + 1.75, tz = h.z
  const cp = Math.cos(cam.pitch), dx = -Math.sin(cam.yaw) * cp, dy = Math.sin(cam.pitch), dz = -Math.cos(cam.yaw) * cp
  const free = city.ray(tx, ty, tz, dx, dy, dz, cam.dist + 0.6) - 0.6
  cam.clip = cam.clip === undefined || free < cam.clip ? free : lerp(cam.clip, free, damp(4, dt))
  const d = Math.max(1.2, Math.min(cam.dist, cam.clip))
  cam.x = tx + dx * d; cam.z = tz + dz * d
  cam.y = Math.max(ty + dy * d, city.floorAt(cam.x, cam.z, ty + dy * d) + 0.4)
  cam.tx = tx; cam.ty = ty + (d < 3 ? 0.3 : 0); cam.tz = tz
  cam.shake = Math.max(0, cam.shake - dt * 2.4)
  if (cam.first) { cam.first = false; cam.px = cam.x; cam.py = cam.y; cam.pz = cam.z; cam.ptx = cam.tx; cam.pty = cam.ty; cam.ptz = cam.tz }
}

export function placeCamera(cam, camera, a, t, reduced) {
  const s = reduced ? 0 : cam.shake * cam.shake * 0.35
  camera.position.set(lerp(cam.px, cam.x, a) + Math.sin(t * 61) * s, lerp(cam.py, cam.y, a) + Math.sin(t * 83) * s, lerp(cam.pz, cam.z, a) + Math.sin(t * 47) * s)
  camera.lookAt(lerp(cam.ptx, cam.tx, a), lerp(cam.pty, cam.ty, a), lerp(cam.ptz, cam.tz, a))
  if (Math.abs(camera.fov - cam.fov) > 0.05) { camera.fov = cam.fov; camera.updateProjectionMatrix() }
}
