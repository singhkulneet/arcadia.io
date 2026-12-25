// The field, stands, crowd, lights and weather, all painted in code.
import * as THREE from 'three'

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647

export const SKIES = {
  day: { top: '#3d8fe0', low: '#cfe8ff', sun: 2.4, sunColor: '#fff2d8', hemi: 1.15, ground: '#3c6a35', fog: '#a9cdee', lamps: 0, label: 'Sunny afternoon' },
  dusk: { top: '#2b2a66', low: '#ff9a5a', sun: 1.7, sunColor: '#ffb070', hemi: 0.95, ground: '#3a3a4a', fog: '#8a5a72', lamps: 0.75, label: 'Golden evening' },
  night: { top: '#04060f', low: '#1a2a4d', sun: 2.0, sunColor: '#e8f0ff', hemi: 0.85, ground: '#1e2c3c', fog: '#0c1428', lamps: 1, label: 'Under the lights' },
  rain: { top: '#2a3340', low: '#6f7c8a', sun: 0.9, sunColor: '#cfd8e6', hemi: 1.0, ground: '#3a4650', fog: '#56626e', lamps: 0.9, label: 'Rain' },
  snow: { top: '#6c7a92', low: '#dfe6ee', sun: 1.3, sunColor: '#e6efff', hemi: 1.5, ground: '#8a96a8', fog: '#c6d0dd', lamps: 0.5, label: 'Snow game' },
}

const PX = 16, FW = 64, FL = 128 // pixels per yard; the painted area is 64 by 128 yards
function paintField(g, home, snow) {
  const r = rnd(9)
  const X = x => (x + FW / 2) * PX, Y = y => (114 - y) * PX // y is yards from the near goal line
  g.fillStyle = '#2c6b31'; g.fillRect(0, 0, FW * PX, FL * PX)
  for (let y = -10; y < 110; y += 5) { g.fillStyle = (y / 5) % 2 ? '#37853b' : '#2f7634'; g.fillRect(X(-26.65), Y(y + 5), 53.3 * PX, 5 * PX) }
  for (let i = 0; i < 26000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,220,.07)' : 'rgba(0,30,0,.11)'; g.fillRect(r() * FW * PX, r() * FL * PX, 2, 5) }
  for (const y of [-10, 100]) { g.fillStyle = home.color; g.globalAlpha = 0.9; g.fillRect(X(-26.65), Y(y + 10), 53.3 * PX, 10 * PX); g.globalAlpha = 1 }
  g.textAlign = 'center'; g.textBaseline = 'middle'
  const word = (text, y, turn) => {
    g.save(); g.translate(X(0), Y(y)); g.rotate(turn)
    g.font = `700 ${5.6 * PX}px B612, sans-serif`; g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.45)'
    g.strokeText(text, 0, 0, 48 * PX); g.fillStyle = home.trim; g.fillText(text, 0, 0, 48 * PX); g.restore()
  }
  word(home.city.toUpperCase(), -5, Math.PI); word(home.name.toUpperCase(), 105, 0)
  // midfield crest: a crown over a diamond
  g.save(); g.translate(X(0), Y(50)); g.globalAlpha = 0.85
  g.fillStyle = home.color; g.beginPath(); g.moveTo(0, -8 * PX); g.lineTo(8 * PX, 0); g.lineTo(0, 8 * PX); g.lineTo(-8 * PX, 0); g.closePath(); g.fill()
  g.lineWidth = 6; g.strokeStyle = home.trim; g.stroke()
  g.fillStyle = home.trim; g.beginPath()
  ;[[-4, 2], [-4.4, -2.6], [-2, -0.4], [0, -3.6], [2, -0.4], [4.4, -2.6], [4, 2]].forEach(([x, y], i) => i ? g.lineTo(x * PX, y * PX) : g.moveTo(x * PX, y * PX))
  g.fill(); g.restore()
  g.fillStyle = '#f2f4ee'
  for (let y = 0; y <= 100; y += 5) g.fillRect(X(-26.65), Y(y) - (y % 100 ? 1.5 : 4), 53.3 * PX, y % 100 ? 3 : 8)
  for (let y = 1; y < 100; y++) if (y % 5) for (const x of [-26.3, -9, 9, 25.7]) g.fillRect(X(x), Y(y) - 1, 0.7 * PX, 2)
  for (const x of [-26.65, 26.65]) g.fillRect(X(x) - 3, Y(110), 6, 120 * PX)
  for (const y of [-10, 110]) g.fillRect(X(-26.65), Y(y) - 3, 53.3 * PX, 6)
  g.font = `700 ${2.6 * PX}px B612, sans-serif`
  for (let y = 10; y < 100; y += 10) for (const [x, turn] of [[-19, Math.PI / 2], [19, -Math.PI / 2]]) { g.save(); g.translate(X(x), Y(y)); g.rotate(turn); g.fillText(String(y <= 50 ? y : 100 - y), 0, 0); g.restore() }
  if (snow) {
    g.fillStyle = 'rgba(240,246,255,.34)'; g.fillRect(0, 0, FW * PX, FL * PX)
    for (let i = 0; i < 2200; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.35})`; g.beginPath(); g.ellipse(r() * FW * PX, r() * FL * PX, 4 + r() * 16, 3 + r() * 8, r() * 3, 0, 7); g.fill() }
  }
}

function paintCrowd(g, w, h, home, seed) {
  const r = rnd(seed)
  g.fillStyle = '#1b2033'; g.fillRect(0, 0, w, h)
  const colors = [home.color, home.color, home.trim, '#d8d4cc', '#c2553f', '#41629a', '#e0b04a', '#6a5a86', '#33384a']
  for (let y = 6; y < h; y += 9) {
    g.fillStyle = 'rgba(255,255,255,.09)'; g.fillRect(0, y + 5, w, 2)
    for (let x = 2 + (y % 18 ? 3 : 0); x < w; x += 7) {
      if (r() < 0.08) continue
      g.fillStyle = colors[Math.floor(r() * colors.length)]; g.fillRect(x, y - 1 + r() * 2, 5, 6)
      g.fillStyle = ['#e8c0a0', '#b98262', '#7c4f36'][Math.floor(r() * 3)]; g.fillRect(x + 1, y - 4 + r() * 2, 3, 3)
    }
  }
  for (let x = 90; x < w; x += 170) { g.fillStyle = '#3a4258'; g.fillRect(x, 0, 12, h) } // aisles
}

export function makeStadium(scene, renderer, level) {
  const group = new THREE.Group(); scene.add(group)
  const things = []
  const keep = x => (things.push(x), x)
  const texture = (c, repeat) => {
    const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    if (repeat) { t.wrapS = THREE.RepeatWrapping; t.repeat.set(repeat, 1) }
    return t
  }
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(keep(geo), keep(mat)); m.position.set(x, y, z); group.add(m); return m }

  const small = level < 2
  const fieldCanvas = canvas(FW * PX / (small ? 2 : 1), FL * PX / (small ? 2 : 1))
  const fieldTex = texture(fieldCanvas)
  const field = mesh(new THREE.PlaneGeometry(FW, FL).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: fieldTex, roughness: 0.95 }), 0, 0, -50)
  field.receiveShadow = level >= 3
  mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#263038', roughness: 1 }), 0, -0.05, -50)

  const crowdA = canvas(1024, 192), crowdB = canvas(1024, 192)
  const texSide = texture(crowdA, 2), texEnd = texture(crowdB, 1)
  const crowdMat = map => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })
  const crowds = []
  const stand = (map, len, x, z, turn) => {
    for (const [back, up, h] of [[0, 3.2, 8], [8.5, 9.5, 8]]) {
      const holder = new THREE.Group(); holder.position.set(x, 0, z); holder.rotation.y = turn; group.add(holder)
      const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(len, h)), keep(crowdMat(map)))
      m.position.set(0, up, -back); m.rotation.x = -0.72; holder.add(m); crowds.push(m)
      const wall = new THREE.Mesh(keep(new THREE.BoxGeometry(len, back ? 1.6 : 1.3, 0.5)), keep(new THREE.MeshStandardMaterial({ color: '#2a3045' })))
      wall.position.set(0, up - h * 0.4, -back + h * 0.34); holder.add(wall)
    }
  }
  stand(texSide, 150, -38, -50, Math.PI / 2); stand(texSide, 150, 38, -50, -Math.PI / 2)
  stand(texEnd, 76, 0, -127, 0); stand(texEnd, 76, 0, 27, Math.PI)

  // Goalposts
  const gold = new THREE.MeshStandardMaterial({ color: '#ffd23a', roughness: 0.35, metalness: 0.5, emissive: '#5a4200' })
  for (const [z, dir] of [[10, 1], [-110, -1]]) {
    mesh(new THREE.CylinderGeometry(0.22, 0.28, 3.4, 8), gold, 0, 1.7, z + dir * 1.2)
    mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.4, 8).rotateX(Math.PI / 2), gold, 0, 3.35, z + dir * 0.55)
    mesh(new THREE.CylinderGeometry(0.14, 0.14, 6.2, 8).rotateZ(Math.PI / 2), gold, 0, 3.35, z)
    for (const x of [-3.1, 3.1]) mesh(new THREE.CylinderGeometry(0.1, 0.1, 8, 8), gold, x, 7.3, z)
  }
  const orange = new THREE.MeshStandardMaterial({ color: '#ff7a1a', emissive: '#552200' })
  for (const x of [-26.9, 26.9]) for (const z of [10, 0, -100, -110]) mesh(new THREE.BoxGeometry(0.3, 0.9, 0.3), orange, x, 0.45, z)

  // Light towers with glow
  const glowC = canvas(128, 128), gg = glowC.getContext('2d'), gr = gg.createRadialGradient(64, 64, 4, 64, 64, 64)
  gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.2, 'rgba(255,240,200,.55)'); gr.addColorStop(1, 'rgba(255,230,180,0)')
  gg.fillStyle = gr; gg.fillRect(0, 0, 128, 128)
  const glowTex = texture(glowC)
  const glowMat = keep(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
  const steel = new THREE.MeshStandardMaterial({ color: '#566076', metalness: 0.6, roughness: 0.5 })
  for (const x of [-50, 50]) for (const z of [-122, -70, -30, 22]) {
    mesh(new THREE.CylinderGeometry(0.4, 0.6, 30, 6), steel, x, 15, z)
    mesh(new THREE.BoxGeometry(1, 3, 6), steel, x, 31, z)
    const s = new THREE.Sprite(glowMat); s.position.set(x * 0.97, 31, z); s.scale.setScalar(16); group.add(s)
  }

  // Team benches
  const bench = new THREE.InstancedMesh(keep(new THREE.CapsuleGeometry(0.33, 0.9, 3, 8)), keep(new THREE.MeshStandardMaterial({ roughness: 0.8 })), 44)
  const mm = new THREE.Matrix4()
  for (let i = 0; i < 44; i++) bench.setMatrixAt(i, mm.makeTranslation((i < 22 ? -30.5 : 30.5) + (i % 3) * 0.35, 0.8, -28 - (i % 22) * 2.1))
  group.add(bench); keep(bench)
  const heads = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(0.28, 10, 8)), keep(new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.3 })), 44)
  for (let i = 0; i < 44; i++) heads.setMatrixAt(i, mm.makeTranslation((i < 22 ? -30.5 : 30.5) + (i % 3) * 0.35, 1.75, -28 - (i % 22) * 2.1))
  group.add(heads); keep(heads)

  // Sky
  const skyC = canvas(2, 256), skyTex = texture(skyC)

  // Markers on the turf
  const stripe = color => mesh(new THREE.PlaneGeometry(53.3, 0.28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }), 0, 0.03, 0)
  const losLine = stripe('#2f8cff'), firstLine = stripe('#ffd400')

  // Snowfall
  const flakes = new Float32Array(900 * 3), fr = rnd(31)
  for (let i = 0; i < 900; i++) flakes.set([(fr() - 0.5) * 60, fr() * 26, (fr() - 0.5) * 60], i * 3)
  const flakeGeo = keep(new THREE.BufferGeometry()); flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakes, 3))
  const snow = new THREE.Points(flakeGeo, keep(new THREE.PointsMaterial({ color: '#ffffff', size: 0.16, transparent: true, opacity: 0.85 })))
  snow.visible = false; snow.frustumCulled = false; group.add(snow)

  // Rain: short streaks that fall fast around wherever the play is
  const DROPS = level >= 2 ? 520 : 240, drops = new Float32Array(DROPS * 6)
  for (let i = 0; i < DROPS; i++) { const x = (fr() - 0.5) * 60, y = fr() * 24, z = (fr() - 0.5) * 60; drops.set([x, y, z, x + 0.05, y - 0.8, z], i * 6) }
  const dropGeo = keep(new THREE.BufferGeometry()); dropGeo.setAttribute('position', new THREE.BufferAttribute(drops, 3))
  const rain = new THREE.LineSegments(dropGeo, keep(new THREE.LineBasicMaterial({ color: '#cfe0f2', transparent: true, opacity: 0.42 })))
  rain.visible = false; rain.frustumCulled = false; group.add(rain)

  // The big boards behind each end zone: the score, lit, so they glow at night
  const boardC = canvas(512, 192), boardTex = texture(boardC)
  const boardMat = keep(new THREE.MeshBasicMaterial({ map: boardTex, fog: false }))
  for (const [z, turn] of [[-139, 0], [39, Math.PI]]) {
    const b = mesh(new THREE.PlaneGeometry(34, 12.75), boardMat, 0, 23, z); b.rotation.y = turn
    const frame = mesh(new THREE.BoxGeometry(36, 14.5, 1), steel, 0, 23, z + (turn ? 0.6 : -0.6))
    frame.rotation.y = turn
    for (const x of [-12, 12]) mesh(new THREE.CylinderGeometry(0.5, 0.6, 18, 6), steel, x, 8, z + (turn ? 0.8 : -0.8))
  }
  let boardKey = ''
  function board(home, away, score, line) {
    const key = home.id + away.id + score.join() + line
    if (key === boardKey) return
    boardKey = key
    const g = boardC.getContext('2d')
    g.fillStyle = '#070b14'; g.fillRect(0, 0, 512, 192)
    g.textBaseline = 'middle'
    ;[home, away].forEach((t, i) => {
      const y = 44 + i * 62
      g.fillStyle = t.color; g.fillRect(14, y - 25, 484, 52)
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(398, y - 25, 100, 52)
      g.font = '700 34px B612, sans-serif'; g.textAlign = 'left'
      g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(t.name.toUpperCase(), 28, y + 2); g.fillStyle = '#ffffff'; g.fillText(t.name.toUpperCase(), 28, y + 2)
      g.font = '700 44px B612, sans-serif'; g.textAlign = 'center'; g.strokeText(String(score[i]), 448, y + 3); g.fillText(String(score[i]), 448, y + 3)
    })
    g.font = '700 26px B612, sans-serif'; g.fillStyle = '#ffd45c'; g.textAlign = 'center'; g.fillText(line, 256, 164)
    boardTex.needsUpdate = true
  }

  const hemi = new THREE.HemisphereLight('#ffffff', '#335533', 1); group.add(hemi)
  const sun = new THREE.DirectionalLight('#ffffff', 2); sun.position.set(24, 40, 18); group.add(sun, sun.target)
  const rim = new THREE.DirectionalLight('#9ec4ff', 0.9); rim.position.set(-30, 18, -40); group.add(rim)
  if (level >= 3) {
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.002
    Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 10, far: 110 })
  }

  function setup(home, weather) {
    const sky = SKIES[weather] || SKIES.day
    paintField(Object.assign(fieldCanvas.getContext('2d'), {}), home, weather === 'snow')
    if (small) { const g = fieldCanvas.getContext('2d'); g.setTransform(0.5, 0, 0, 0.5, 0, 0); paintField(g, home, weather === 'snow'); g.setTransform(1, 0, 0, 1, 0, 0) }
    fieldTex.needsUpdate = true
    paintCrowd(crowdA.getContext('2d'), 1024, 192, home, 5); paintCrowd(crowdB.getContext('2d'), 1024, 192, home, 77)
    texSide.needsUpdate = texEnd.needsUpdate = true
    for (const c of crowds) c.material.color.set(weather === 'night' ? '#8d93b8' : weather === 'dusk' ? '#c8a8a0' : '#ffffff')
    const g = skyC.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 256)
    grad.addColorStop(0, sky.top); grad.addColorStop(0.55, sky.low); grad.addColorStop(1, sky.fog)
    g.fillStyle = grad; g.fillRect(0, 0, 2, 256); skyTex.needsUpdate = true
    scene.background = skyTex
    scene.fog = new THREE.Fog(sky.fog, 70, 230)
    hemi.intensity = sky.hemi; hemi.groundColor.set(sky.ground); sun.intensity = sky.sun; sun.color.set(sky.sunColor)
    glowMat.opacity = sky.lamps
    for (let i = 0; i < 44; i++) bench.setColorAt(i, new THREE.Color(i < 22 ? home.color : '#e8eaee'))
    bench.instanceColor.needsUpdate = true
    for (let i = 0; i < 44; i++) heads.setColorAt(i, new THREE.Color(i < 22 ? home.helmet : '#c9ced6'))
    heads.instanceColor.needsUpdate = true
    snow.visible = weather === 'snow'
    rain.visible = weather === 'rain'
    field.material.roughness = weather === 'rain' ? 0.5 : 0.95 // wet turf catches the lamps
    for (const c of crowds) if (weather === 'rain') c.material.color.set('#9aa2b4')
    boardKey = ''
  }

  return {
    setup, board,
    lines(los, first) {
      losLine.visible = los != null; firstLine.visible = first != null && first < 100
      if (los != null) losLine.position.z = -los
      if (first != null) firstLine.position.z = -first
    },
    update(dt, focusZ, excite, time) {
      sun.position.set(24, 40, focusZ + 18); sun.target.position.set(0, 0, focusZ)
      crowds.forEach((c, i) => { c.position.y = (i % 2 ? 9.5 : 3.2) + (excite > 0.05 ? Math.abs(Math.sin(time * 9 + i * 1.7)) * excite * 0.35 : 0) })
      if (snow.visible) {
        const a = flakeGeo.attributes.position.array
        for (let i = 0; i < a.length; i += 3) { a[i + 1] -= dt * (2.2 + (i % 7) * 0.2); a[i] += Math.sin(time + i) * dt * 0.4; if (a[i + 1] < 0) a[i + 1] += 26 }
        flakeGeo.attributes.position.needsUpdate = true
        snow.position.z = focusZ
      }
      if (rain.visible) {
        const a = dropGeo.attributes.position.array, fall = dt * 20
        for (let i = 0; i < a.length; i += 6) { a[i + 1] -= fall; a[i + 4] -= fall; if (a[i + 4] < 0) { a[i + 1] += 24; a[i + 4] += 24 } }
        dropGeo.attributes.position.needsUpdate = true
        rain.position.z = focusZ
      }
    },
    dispose() { for (const t of things) t.dispose && t.dispose(); gold.dispose(); orange.dispose(); steel.dispose() },
  }
}
