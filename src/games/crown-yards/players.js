// Twenty-two players built from instanced parts, so the whole field costs about twenty draw calls however it moves.
import * as THREE from 'three'

const M = () => new THREE.Matrix4()
const root = M(), body = M(), limb = M(), part = M(), tmp = M()
const q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)
const at = (out, parent, x, y, z, rx = 0, ry = 0, rz = 0) => out.multiplyMatrices(parent, tmp.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one))

const SKINS = ['#f1c7a3', '#d9a47b', '#b87a52', '#8a5638', '#633b26']
const NUMBERS = [[12, 28, 61, 66, 73, 70, 78, 81, 88, 14, 85], [97, 92, 99, 90, 52, 55, 58, 21, 24, 31, 40]]
const lum = c => { const k = new THREE.Color(c); return k.r * 0.3 + k.g * 0.6 + k.b * 0.1 }

export function makeSquads(scene, level) {
  const n = 25, meshes = {}, group = new THREE.Group() // 22 players and three officials
  scene.add(group)
  const geo = {
    hips: new THREE.CylinderGeometry(0.25, 0.22, 0.32, 10), chest: new THREE.CylinderGeometry(0.34, 0.25, 0.62, 10),
    pads: new THREE.SphereGeometry(0.34, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), helmet: new THREE.SphereGeometry(0.25, 16, 12), stripe: new THREE.TorusGeometry(0.252, 0.03, 4, 18, Math.PI),
    mask: new THREE.TorusGeometry(0.15, 0.022, 5, 12, Math.PI), neck: new THREE.CylinderGeometry(0.09, 0.11, 0.14, 6),
    upper: new THREE.CapsuleGeometry(0.11, 0.26, 3, 8), fore: new THREE.CapsuleGeometry(0.085, 0.28, 3, 8), hand: new THREE.SphereGeometry(0.085, 8, 6),
    thigh: new THREE.CapsuleGeometry(0.135, 0.3, 3, 8), shin: new THREE.CapsuleGeometry(0.09, 0.34, 3, 8), shoe: new THREE.BoxGeometry(0.17, 0.12, 0.34),
  }
  const mat = (rough, metal = 0) => new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal })
  const cloth = mat(0.75), shell = mat(0.22, 0.35), skin = mat(0.6)
  const add = (name, g, m, count) => {
    const mesh = new THREE.InstancedMesh(geo[g], m, count)
    mesh.frustumCulled = false
    mesh.castShadow = level >= 3
    meshes[name] = mesh; group.add(mesh)
  }
  add('hips', 'hips', cloth, n); add('chest', 'chest', cloth, n); add('pads', 'pads', cloth, n); add('helmet', 'helmet', shell, n); add('stripe', 'stripe', shell, n)
  add('mask', 'mask', mat(0.35, 0.7), n); add('neck', 'neck', skin, n)
  add('upper', 'upper', cloth, n * 2); add('fore', 'fore', skin, n * 2); add('hand', 'hand', skin, n * 2)
  add('thigh', 'thigh', cloth, n * 2); add('shin', 'shin', cloth, n * 2); add('shoe', 'shoe', cloth, n * 2)

  // Soft contact shadow under everyone
  const sc = document.createElement('canvas'); sc.width = sc.height = 64
  const sg = sc.getContext('2d'), grd = sg.createRadialGradient(32, 32, 4, 32, 32, 32)
  grd.addColorStop(0, 'rgba(0,0,0,.55)'); grd.addColorStop(1, 'rgba(0,0,0,0)')
  sg.fillStyle = grd; sg.fillRect(0, 0, 64, 64)
  const shadowTex = new THREE.CanvasTexture(sc)
  const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }), n)
  shadows.frustumCulled = false
  group.add(shadows)

  // Numbers: one canvas per player, repainted when the teams change
  const plates = Array.from({ length: n }, () => {
    const c = document.createElement('canvas'); c.width = c.height = 64
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }))
    mesh.matrixAutoUpdate = false; group.add(mesh)
    return { c, tex, mesh }
  })

  const color = new THREE.Color()
  const paint = (name, i, c) => meshes[name].setColorAt(i, color.set(c))
  let dressed = ''

  /** offense and defense are team records; home wears its colour, the visitors wear white. */
  function dress(offense, defense, offHome) {
    const key = offense.id + defense.id + offHome
    if (key === dressed) return
    dressed = key
    for (let i = 22; i < n; i++) { // officials: white shirts, black sleeves and trousers, white caps
      paint('chest', i, '#f4f4f1'); paint('pads', i, '#16181d'); paint('hips', i, '#16181d'); paint('helmet', i, '#f4f4f1'); paint('stripe', i, '#16181d'); paint('mask', i, '#f4f4f1'); paint('neck', i, SKINS[i % SKINS.length])
      for (const k of [i * 2, i * 2 + 1]) { paint('upper', k, '#16181d'); paint('fore', k, '#f4f4f1'); paint('hand', k, SKINS[i % SKINS.length]); paint('thigh', k, '#16181d'); paint('shin', k, '#f4f4f1'); paint('shoe', k, '#101114') }
    }
    for (let i = 0; i < 22; i++) {
      const side = i < 11 ? 0 : 1, team = side ? defense : offense, home = side ? !offHome : offHome
      const jersey = home ? (lum(team.color) > 0.55 ? team.trim : team.color) : '#eef0f3'
      const accent = home ? (lum(team.color) > 0.55 ? team.color : team.trim) : team.color
      const pants = home ? '#d9dce2' : team.color
      const tone = SKINS[(i * 7 + 3 + team.id.charCodeAt(0)) % SKINS.length]
      paint('chest', i, jersey); paint('pads', i, jersey); paint('hips', i, pants); paint('helmet', i, team.helmet); paint('stripe', i, lum(team.helmet) > 0.5 ? team.color : team.trim)
      paint('mask', i, '#c9ced6'); paint('neck', i, tone)
      const skillful = side ? i % 11 >= 7 : [1, 7, 8, 9, 10].includes(i) // backs and receivers wear gloves and light boots
      for (const k of [i * 2, i * 2 + 1]) { paint('upper', k, jersey); paint('fore', k, tone); paint('hand', k, skillful ? accent : tone); paint('thigh', k, pants); paint('shin', k, accent); paint('shoe', k, skillful ? '#e9ebef' : '#1c1e24') }
      const p = plates[i], g = p.c.getContext('2d')
      g.clearRect(0, 0, 64, 64)
      g.font = '700 44px B612, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.lineWidth = 7; g.strokeStyle = lum(jersey) > 0.5 ? '#ffffff' : '#10131a'; g.strokeText(NUMBERS[side][i % 11], 32, 34)
      g.fillStyle = lum(jersey) > 0.5 ? (lum(accent) < 0.5 ? accent : '#15181f') : '#ffffff'; g.fillText(NUMBERS[side][i % 11], 32, 34)
      p.tex.needsUpdate = true
    }
    for (const k in meshes) if (meshes[k].instanceColor) meshes[k].instanceColor.needsUpdate = true
  }

  const hide = M().makeScale(0, 0, 0)
  const set = (name, i, m) => meshes[name].setMatrixAt(i, m)
  const smooth = []

  /** players from the sim; alpha interpolates; extra: { live, ballTo, cheer } */
  function pose(players, alpha, time, extra) {
    for (let i = 0; i < n; i++) {
      const p = i < 22 ? players && players[i] : extra.refs && extra.refs[i - 22]
      if (!p || p.gone) {
        for (const k in meshes) { const two = meshes[k].count === n * 2; set(k, two ? i * 2 : i, hide); if (two) set(k, i * 2 + 1, hide) }
        shadows.setMatrixAt(i, hide); plates[i].mesh.visible = false
        continue
      }
      const x = p.px + (p.x - p.px) * alpha, y = p.py + (p.y - p.py) * alpha
      const speed = Math.hypot(p.vx, p.vy)
      const line = p.role === 'C' || p.role === 'LG' || p.role === 'RG' || p.role === 'LT' || p.role === 'RT' || p.role === 'DT' || p.role === 'DE'
      const big = line ? 1.1 : p.role === 'TE' || p.role === 'MLB' || p.role === 'LB' ? 1.03 : 0.96
      const s = Math.sin(p.phase * 2.1), c = Math.cos(p.phase * 2.1), run = Math.min(1, speed / 6)
      // lean, bob, hips, knees, shoulders, elbows
      let lean = 0.08 + run * 0.22, lift = Math.abs(c) * 0.09 * run, hipL = s * 0.95 * run, hipR = -s * 0.95 * run
      let kneeL = 0.15 + Math.max(0, c) * 1.3 * run, kneeR = 0.15 + Math.max(0, -c) * 1.3 * run
      let armL = -s * 1.0 * run, armR = s * 1.0 * run, elL = -0.5 - run * 0.8, elR = -0.5 - run * 0.8, spread = 0.12, flat = 0, roll = 0
      if (p.state === 'set') {
        if (line) { lean = 0.85; lift = -0.28; hipL = -1.05; hipR = -0.55; kneeL = 1.6; kneeR = 1.1; armL = -0.9; armR = -0.2; elL = -0.1 }
        else { lean = 0.3; lift = -0.12; hipL = -0.45; hipR = -0.25; kneeL = 0.8; kneeR = 0.55; armL = armR = -0.35; elL = elR = -0.9 }
        lift += Math.sin(time * 2 + i) * 0.008
      }
      if (p.foe) { lean = 0.35; armL = armR = -1.4 + s * 0.1; elL = elR = -0.35; lift -= 0.1; kneeL += 0.3; kneeR += 0.3; hipL -= 0.2; hipR -= 0.2 }
      if (p.state === 'throw') { const k = Math.min(1, p.t / 0.3); armR = -2.9 + k * 2.3; elR = -1.4 + k * 1.2; armL = -0.8; lean = -0.1 + k * 0.4; spread = 0.3 }
      if (extra.ballTo === i) { armL = armR = -2.4; elL = elR = -0.25; spread = 0.25 }
      if (p.jump > 0) { armL = armR = -2.9; elL = elR = -0.1; lift += Math.sin((p.jump / 0.7) * Math.PI) * 0.55; lean = 0 }
      if (p.arm > 0) { armL = -1.5; elL = -0.05; spread = 0.3 }
      if (p.juke > 0) roll = p.jdir * Math.sin((p.juke / 0.45) * Math.PI) * 0.45
      if (p.state === 'dive') { flat = Math.min(1, p.t / 0.22) * 1.35; armL = armR = -2.8; elL = elR = -0.1; hipL = hipR = 0.2; kneeL = kneeR = 0.2 }
      if (p.state === 'fall') { flat = Math.min(1, p.t / 0.28) * 1.2; lean = 0.5; armL = -1.6; armR = -0.4; kneeL = 0.9; kneeR = 0.5 }
      if (p.state === 'down') { flat = Math.min(1, 0.4 + p.t / 0.2) * 1.55; armL = -2.2; armR = -0.6; hipL = -0.3; hipR = 0.3; kneeL = 0.9; kneeR = 0.3 }
      if (p.state === 'stumble') { lean = 0.8; armL = -1.8; armR = 0.6; lift -= 0.2; kneeL = 1.2 }
      if (p.holds) { armR = -0.5; elR = -1.9 } // tuck the ball
      if (p.signal) { armL = armR = -3.1; elL = elR = 0; spread = 0.12; lean = 0 } // touchdown: both arms straight up
      if (extra.cheer === p.team && p.state !== 'down') { armL = armR = -3.0 + Math.sin(time * 9 + i) * 0.25; elL = elR = -0.2; lift += Math.max(0, Math.sin(time * 8 + i * 2)) * 0.22; spread = 0.45; lean = 0 }
      // ease between poses so a change of state never snaps
      const want = [lean, lift, hipL, hipR, kneeL, kneeR, armL, armR, elL, elR, spread, flat, roll]
      const have = smooth[i] || (smooth[i] = want.slice())
      for (let k = 0; k < want.length; k++) have[k] += (want[k] - have[k]) * (k === 2 || k === 3 ? 0.7 : 0.3)
      ;[lean, lift, hipL, hipR, kneeL, kneeR, armL, armR, elL, elR, spread, flat, roll] = have

      root.compose(v.set(x, 0, -y), q.setFromEuler(e.set(0, Math.PI - p.face, 0)), one)
      at(body, root, 0, Math.max(0.22, 1.02 + lift - flat * 0.52), 0, lean + flat, 0, roll)
      body.scale(v.set(big, 1, big))
      set('hips', i, at(part, body, 0, 0.02, 0))
      set('chest', i, at(part, body, 0, 0.47, 0.01))
      set('pads', i, at(part, body, 0, 0.66, 0, 0, 0, 0).scale(v.set(1.28, 0.75, 0.95)))
      set('neck', i, at(part, body, 0, 0.9, 0.02))
      at(limb, body, 0, 1.1, 0.04, -lean * 0.7)
      set('helmet', i, at(part, limb, 0, 0, 0))
      set('stripe', i, at(part, limb, 0, 0, 0, 0, -Math.PI / 2, 0))
      set('mask', i, at(part, limb, 0, -0.07, 0.17, Math.PI / 2, 0, 0))
      for (let side = 0; side < 2; side++) {
        const sx = side ? -1 : 1, arm = side ? armR : armL, el = side ? elR : elL
        at(limb, body, sx * 0.42, 0.7, 0, arm, 0, sx * spread)
        set('upper', i * 2 + side, at(part, limb, 0, -0.2, 0))
        at(part, limb, 0, -0.38, 0, el); limb.copy(part)
        set('fore', i * 2 + side, at(part, limb, 0, -0.18, 0))
        set('hand', i * 2 + side, at(part, limb, 0, -0.39, 0))
        const hip = (side ? hipR : hipL) - lean * 0.6 - flat * 0.1, knee = side ? kneeR : kneeL
        at(limb, body, sx * 0.17, -0.06, 0, hip - lean * 0.4, 0, sx * 0.04)
        set('thigh', i * 2 + side, at(part, limb, 0, -0.23, 0))
        at(part, limb, 0, -0.48, 0, knee); limb.copy(part)
        set('shin', i * 2 + side, at(part, limb, 0, -0.22, 0))
        set('shoe', i * 2 + side, at(part, limb, 0, -0.47, 0.07))
      }
      const plate = plates[i].mesh
      plate.visible = i < 22
      if (i < 22) { at(plate.matrix, body, 0, 0.5, -0.325, 0.06, Math.PI, 0); plate.matrixWorldNeedsUpdate = true }
      shadows.setMatrixAt(i, part.makeScale(big, 1, big + flat * 0.7).setPosition(x, 0.02, -y))
    }
    for (const k in meshes) meshes[k].instanceMatrix.needsUpdate = true
    shadows.instanceMatrix.needsUpdate = true
  }

  function dispose() {
    for (const g of Object.values(geo)) g.dispose()
    for (const m of Object.values(meshes)) { m.material.dispose(); m.dispose() }
    for (const p of plates) { p.tex.dispose(); p.mesh.material.dispose(); p.mesh.geometry.dispose() }
    shadowTex.dispose(); shadows.geometry.dispose(); shadows.material.dispose(); shadows.dispose()
  }

  return { dress, pose, dispose }
}
