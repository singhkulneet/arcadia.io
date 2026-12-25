// The arenas. Each is a painted sky, one lit and one glowing batch of props, a textured floor and a few moving parts.
import * as THREE from 'three'

export const STAGES = [
  { id: 'rooftop', name: 'Neon Rooftop', note: 'Dusk over the city' },
  { id: 'harbor', name: 'Frozen Harbor', note: 'Under the aurora' },
  { id: 'garden', name: 'Blossom Court', note: 'Sunrise in the hills' },
  { id: 'foundry', name: 'Molten Foundry', note: 'Heat and hammers' },
  { id: 'pier', name: 'Tideway Pier', note: 'Sunset on the boards' },
  { id: 'summit', name: 'Owner’s Box', note: 'Above the whole city' },
]

function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647 }

function canvas(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  paint(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

class Batch {
  constructor() { this.pos = []; this.nor = []; this.col = [] }
  add(geo, color, [x, y, z], rot = [0, 0, 0], scale = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)))
    const c = new THREE.Color(color), p = g.attributes.position, n = g.attributes.normal
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.nor.push(n.getX(i), n.getY(i), n.getZ(i)); this.col.push(c.r, c.g, c.b)
    }
    g.dispose(); if (g !== geo) geo.dispose()
  }
  box(w, h, d, color, at, rot) { this.add(new THREE.BoxGeometry(w, h, d), color, at, rot) }
  cyl(rt, rb, h, color, at, rot, seg = 10) { this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, at, rot) }
  ball(r, color, at, scale, seg = 10) { this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3)), color, at, [0, 0, 0], scale) }
  mesh(material) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    return new THREE.Mesh(g, material)
  }
}

function sky(g, w, h, stops) {
  const gr = g.createLinearGradient(0, 0, 0, h)
  stops.forEach(([at, c]) => gr.addColorStop(at, c))
  g.fillStyle = gr; g.fillRect(0, 0, w, h)
}
function glow(g, x, y, r, inner, outer = 'rgba(0,0,0,0)') {
  const gr = g.createRadialGradient(x, y, 0, x, y, r)
  gr.addColorStop(0, inner); gr.addColorStop(1, outer)
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2)
}
function stars(g, w, h, n, r) {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.7})`; const s = r() < 0.06 ? 3 : 1.5; g.fillRect(r() * w, r() * h, s, s) }
}
function skyline(g, w, base, r, color, lit, min, max, gap = 2) {
  for (let x = 0; x < w;) {
    const bw = 28 + r() * 70, bh = min + r() * (max - min)
    g.fillStyle = color; g.fillRect(x, base - bh, bw, bh + 400)
    if (r() < 0.3) g.fillRect(x + bw / 2 - 2, base - bh - 26, 4, 28)
    if (lit) for (let wy = base - bh + 10; wy < base; wy += 13) for (let wx = x + 6; wx < x + bw - 8; wx += 11) {
      if (r() < 0.24) { g.fillStyle = lit[Math.floor(r() * lit.length)]; g.fillRect(wx, wy, 5, 6) }
    }
    x += bw + gap
  }
}
function ridge(g, w, h, r, y, amp, color) {
  g.fillStyle = color; g.beginPath(); g.moveTo(0, h)
  let v = y
  for (let x = 0; x <= w; x += 40) { v += (r() - 0.5) * amp; v = v * 0.85 + y * 0.15; g.lineTo(x, v - Math.abs(Math.sin(x / 210)) * amp) }
  g.lineTo(w, h); g.fill()
}

const sign = (text, color) => canvas(512, 128, (g, w, h) => {
  g.strokeStyle = color; g.lineWidth = 8; g.shadowColor = color; g.shadowBlur = 24
  g.strokeRect(16, 16, w - 32, h - 32)
  g.fillStyle = '#fff'; g.font = 'italic 800 66px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(text, w / 2, h / 2 + 4); g.fillText(text, w / 2, h / 2 + 4)
})

const DEF = {
  summit: {
    fog: ['#1a1230', 17, 48], hemi: ['#ffe2b0', '#1c1430', 1.25], key: ['#fff0d0', 1.8, [-3, 8, 5]], back: ['#8a6bff', 1.3], rim: '#ffd060',
    crowd: ['#2a2038', '#3a2a50', '#1f1830'],
    motes: { color: '#ffd870', n: 70, vy: -0.35, vx: 0.15, size: 0.05 },
    sky(g, w, h, r) {
      sky(g, w, h, [[0, '#05030f'], [0.55, '#181040'], [0.8, '#43246a'], [1, '#c2803a']])
      stars(g, w, h * 0.55, 380, r)
      for (const x of [w * 0.18, w * 0.5, w * 0.83]) {
        const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(255,220,150,.35)'); gr.addColorStop(1, 'rgba(255,220,150,0)')
        g.fillStyle = gr; g.beginPath(); g.moveTo(x - 8, h * 0.85); g.lineTo(x - 130, 0); g.lineTo(x + 30, 0); g.lineTo(x + 8, h * 0.85); g.fill()
      }
      skyline(g, w, h * 0.86, r, '#1a1036', ['#ffd36e', '#fff1c0', '#9fc8ff'], 30, 150)
      skyline(g, w, h * 0.93, r, '#0d081e', ['#ffd36e', '#ff9a6a'], 20, 110)
    },
    floor(g, w, h, r) {
      g.fillStyle = '#1b1624'; g.fillRect(0, 0, w, h)
      for (let y = 0, row = 0; y < h; y += 96, row++) for (let x = 0, col = 0; x < w; x += 96, col++) {
        g.fillStyle = (row + col) % 2 ? `hsl(265,18%,${13 + r() * 3}%)` : `hsl(265,14%,${20 + r() * 3}%)`; g.fillRect(x, y, 96, 96)
      }
      for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(255,255,255,.07)'; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + r() * 90, y + r() * 30, x + 90 + r() * 90, y - 20 + r() * 40); g.stroke() }
      g.strokeStyle = '#d6a84a'; g.lineWidth = 8; g.strokeRect(24, 24, w - 48, h - 48)
      g.beginPath(); g.ellipse(w / 2, h * 0.6, w * 0.24, h * 0.24, 0, 0, 7); g.stroke()
      g.lineWidth = 3; g.beginPath(); g.ellipse(w / 2, h * 0.6, w * 0.19, h * 0.19, 0, 0, 7); g.stroke()
      glow(g, w / 2, h * 0.6, w * 0.3, 'rgba(255,200,90,.22)')
    },
    build(lit, bright, r, root, moving) {
      for (const x of [-8.2, -5.4, 5.4, 8.2]) {
        lit.cyl(0.28, 0.34, 5, '#2b2238', [x, 2.5, -6.6], [0, 0, 0], 12)
        for (const y of [0.15, 4.4]) lit.cyl(0.42, 0.42, 0.22, '#c79a3a', [x, y, -6.6], [0, 0, 0], 12)
        bright.box(0.07, 3.6, 0.07, '#ffd36e', [x, 2.3, -6.28])
      }
      for (const s of [-1, 1]) {
        lit.box(1.5, 2.6, 0.08, '#6d1f3a', [s * 6.8, 2.6, -7]); lit.box(1.7, 0.1, 0.14, '#c79a3a', [s * 6.8, 3.95, -6.95])
        lit.add(new THREE.TorusGeometry(0.4, 0.06, 6, 20), '#d6a84a', [s * 6.8, 2.8, -6.9])
      }
      for (let x = -5; x <= 5; x += 0.5) lit.cyl(0.025, 0.025, 0.62, '#c79a3a', [x, 0.31, -5.3])
      lit.box(10.4, 0.07, 0.1, '#e0b85a', [0, 0.65, -5.3])
      const ringMat = new THREE.MeshBasicMaterial({ color: '#ffcf5a', toneMapped: false })
      for (const [rad, y, speed] of [[2.1, 3.3, 0.35], [1.6, 3.3, -0.5]]) {
        const m = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.035, 6, 56), ringMat)
        m.position.set(0, y, -8.5); root.add(m)
        moving.push(dt => { m.rotation.y += speed * dt; m.rotation.x += speed * 0.4 * dt })
      }
    },
  },
  rooftop: {
    crowd: ['#2c1745', '#40205c', '#231238'],
    fog: ['#3a1d5c', 16, 46], hemi: ['#b9a4ff', '#2a1838', 1.25], key: ['#ffd2b0', 1.7, [-4, 7, 5]], back: ['#ff4fa3', 1.1], rim: '#ff6ec7',
    motes: { color: '#9fd8ff', n: 110, vy: -5.5, vx: -0.8, size: 0.035 },
    sky(g, w, h, r) {
      sky(g, w, h, [[0, '#120a2e'], [0.45, '#4b1d6b'], [0.68, '#d6497a'], [0.8, '#ffab6b']])
      stars(g, w, h * 0.45, 260, r)
      glow(g, w * 0.7, h * 0.3, 190, 'rgba(255,230,210,.5)'); g.fillStyle = '#fff1dc'; g.beginPath(); g.arc(w * 0.7, h * 0.3, 52, 0, 7); g.fill()
      skyline(g, w, h * 0.78, r, '#4a2468', ['#ffb3d1', '#ffe2a8'], 60, 250, 6)
      skyline(g, w, h * 0.86, r, '#27113f', ['#6fe6ff', '#ffd36e', '#ff7ab8'], 70, 210)
    },
    floor(g, w, h, r) {
      g.fillStyle = '#3b3350'; g.fillRect(0, 0, w, h)
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.12)'; g.fillRect(r() * w, r() * h, 2 + r() * 5, 2 + r() * 3) }
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3
      for (let x = 0; x <= w; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() }
      for (let i = 0; i < 7; i++) glow(g, r() * w, r() * h, 60 + r() * 90, i % 2 ? 'rgba(255,90,180,.22)' : 'rgba(90,220,255,.2)')
      g.strokeStyle = '#6fe6ff'; g.lineWidth = 7; g.beginPath(); g.ellipse(w / 2, h * 0.6, w * 0.24, h * 0.24, 0, 0, 7); g.stroke()
      g.strokeStyle = '#ff5fae'; g.lineWidth = 3; g.beginPath(); g.ellipse(w / 2, h * 0.6, w * 0.27, h * 0.28, 0, 0, 7); g.stroke()
    },
    build(lit, bright, r, root) {
      lit.box(19, 0.55, 0.5, '#4d4366', [0, 0.27, -5.2]); lit.box(19.4, 0.1, 0.7, '#6a5d8a', [0, 0.59, -5.2])
      bright.box(19, 0.04, 0.02, '#ff5fae', [0, 0.47, -4.93])
      for (const [x, z, s] of [[-7.2, -7, 1.1], [6.6, -8, 0.9]]) {
        for (const dx of [-0.7, 0.7]) for (const dz of [-0.6, 0.6]) lit.cyl(0.07, 0.07, 2 * s, '#2c2440', [x + dx * s, s, z + dz * s])
        lit.cyl(1.05 * s, 1.05 * s, 1.5 * s, '#7a4b56', [x, 2.6 * s, z], [0, 0, 0], 14); lit.cyl(0, 1.15 * s, 0.6 * s, '#4a2f3c', [x, 3.65 * s, z], [0, 0, 0], 14)
        for (const y of [2.2, 3.0]) lit.cyl(1.08 * s, 1.08 * s, 0.07, '#2c2440', [x, y * s, z], [0, 0, 0], 14)
      }
      for (let i = 0; i < 14; i++) {
        const x = -13 + i * 2 + r(), hh = 2 + r() * 4.5, z = -14 - r() * 5
        lit.box(1.5, hh, 1.2, '#2d1c4e', [x, hh / 2 - 1.5, z])
        for (let y = 0; y < hh - 2; y += 0.42) for (let dx = -0.5; dx <= 0.5; dx += 0.34) if (r() < 0.3) bright.box(0.14, 0.18, 0.02, r() < 0.5 ? '#ffd989' : '#7fe8ff', [x + dx, y, z + 0.61])
      }
      for (const x of [-4.4, -2.9, 3.4]) { lit.box(1.1, 0.5, 0.8, '#59506f', [x, 0.25, -6.3]); lit.cyl(0.28, 0.28, 0.06, '#1d1830', [x, 0.52, -6.3]) }
      for (const [text, color, x, y] of [['NIGHT MARKET', '#ff3fa0', -4.9, 2.0], ['SKY NOODLES', '#4fe4ff', 4.9, 2.15]]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.7), new THREE.MeshBasicMaterial({ map: sign(text, color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
        m.position.set(x, y, -6); root.add(m)
        lit.cyl(0.04, 0.04, y - 0.3, '#201833', [x - 1.2, (y - 0.3) / 2, -6.05]); lit.cyl(0.04, 0.04, y - 0.3, '#201833', [x + 1.2, (y - 0.3) / 2, -6.05])
      }
    },
  },
  pier: {
    crowd: ['#3a2440', '#4d2c48', '#2a1a34'],
    fog: ['#c8705a', 18, 50], hemi: ['#ffd9b0', '#3a2a4a', 1.3], key: ['#ffe2b8', 1.7, [-4, 6, 5]], back: ['#ff7a4a', 1.4], rim: '#ffb070',
    motes: { color: '#ffe6b0', n: 60, vy: 0.12, vx: 0.5, size: 0.04 },
    sky(g, w, h, r) {
      sky(g, w, h, [[0, '#1c2350'], [0.3, '#5a3f7c'], [0.52, '#d8617a'], [0.68, '#ff9a5a'], [0.76, '#ffd08a']])
      stars(g, w, h * 0.3, 120, r)
      const sx = w * 0.6, sy = h * 0.74
      glow(g, sx, sy, 520, 'rgba(255,220,150,.55)'); glow(g, sx, sy, 190, 'rgba(255,245,210,.9)')
      g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(sx, sy, 78, 0, 7); g.fill()
      // long evening clouds, lit from below
      for (let i = 0; i < 16; i++) {
        const x = r() * w, y = h * (0.2 + r() * 0.42), cw = 180 + r() * 380, ch = 10 + r() * 20
        const gr = g.createLinearGradient(0, y - ch, 0, y + ch); gr.addColorStop(0, 'rgba(90,60,120,.55)'); gr.addColorStop(1, 'rgba(255,170,120,.75)')
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, cw, ch, 0, 0, 7); g.fill()
      }
      // the sea, with the sun's road across it
      const sea = g.createLinearGradient(0, h * 0.76, 0, h); sea.addColorStop(0, '#f6a66a'); sea.addColorStop(0.25, '#a8597a'); sea.addColorStop(1, '#2a2a5e')
      g.fillStyle = sea; g.fillRect(0, h * 0.76, w, h * 0.24)
      for (let i = 0; i < 260; i++) { const y = h * 0.765 + r() * h * 0.2, k = (y - h * 0.76) / (h * 0.24), x = sx + (r() - 0.5) * (60 + k * 900); g.fillStyle = `rgba(255,240,200,${0.5 - k * 0.3})`; g.fillRect(x, y, 14 + r() * 50 * (0.3 + k), 2 + k * 2) }
      for (let i = 0; i < 180; i++) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(r() * w, h * 0.77 + r() * h * 0.22, 20 + r() * 60, 1.5) }
      // a headland and its lighthouse
      g.fillStyle = '#3a2748'; g.beginPath(); g.moveTo(0, h * 0.77); g.quadraticCurveTo(w * 0.1, h * 0.66, w * 0.22, h * 0.735); g.lineTo(w * 0.3, h * 0.77); g.fill()
      g.fillStyle = '#f2e6da'; g.fillRect(w * 0.115, h * 0.615, 14, 78); g.fillStyle = '#c8452c'; g.fillRect(w * 0.115, h * 0.64, 14, 14); g.fillRect(w * 0.113, h * 0.607, 18, 9)
      glow(g, w * 0.118, h * 0.612, 70, 'rgba(255,250,200,.8)')
      for (let i = 0; i < 5; i++) { const x = w * (0.72 + r() * 0.26), y = h * (0.765 + r() * 0.03); g.fillStyle = '#2a1c3c'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 26, y); g.lineTo(x + 20, y + 6); g.lineTo(x + 4, y + 6); g.fill(); g.beginPath(); g.moveTo(x + 12, y); g.lineTo(x + 12, y - 30); g.lineTo(x + 28, y - 4); g.fill() }
    },
    floor(g, w, h, r) {
      g.fillStyle = '#6a4a38'; g.fillRect(0, 0, w, h)
      for (let y = 0; y < h; y += 48) {
        let x = -r() * 200
        while (x < w) {
          const len = 220 + r() * 260
          g.fillStyle = `hsl(${20 + r() * 12},${28 + r() * 10}%,${30 + r() * 10}%)`; g.fillRect(x, y, len - 3, 45)
          g.strokeStyle = 'rgba(40,20,14,.22)'; g.lineWidth = 1
          for (let i = 0; i < 4; i++) { const yy = y + 6 + r() * 34; g.beginPath(); g.moveTo(x + 4, yy); g.bezierCurveTo(x + len * 0.3, yy + (r() - 0.5) * 8, x + len * 0.6, yy + (r() - 0.5) * 8, x + len - 8, yy); g.stroke() }
          g.fillStyle = 'rgba(30,16,12,.55)'; g.beginPath(); g.arc(x + 12, y + 12, 2.6, 0, 7); g.arc(x + 12, y + 34, 2.6, 0, 7); g.arc(x + len - 14, y + 12, 2.6, 0, 7); g.arc(x + len - 14, y + 34, 2.6, 0, 7); g.fill()
          x += len
        }
        g.fillStyle = 'rgba(20,10,10,.6)'; g.fillRect(0, y + 45, w, 3)
      }
      for (let i = 0; i < 26; i++) glow(g, r() * w, r() * h, 30 + r() * 80, 'rgba(255,190,130,.16)') // wet patches catching the sun
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 7; g.beginPath(); g.ellipse(w / 2, h * 0.6, w * 0.25, h * 0.25, 0, 0, 7); g.stroke()
      g.strokeStyle = 'rgba(47,208,200,.8)'; g.lineWidth = 3; g.beginPath(); g.ellipse(w / 2, h * 0.6, w * 0.22, h * 0.22, 0, 0, 7); g.stroke()
    },
    build(lit, bright, r, root, moving) {
      // rail, posts and a string of lights along the back of the pier
      for (let x = -9; x <= 9; x += 1.5) { lit.cyl(0.07, 0.09, 1.0, '#f2e6da', [x, 0.5, -5.2]); lit.ball(0.11, '#2fd0c8', [x, 1.04, -5.2]) }
      for (const y of [0.45, 0.85]) lit.box(18, 0.06, 0.06, '#f2e6da', [0, y, -5.2])
      for (const x of [-7.5, -2.5, 2.5, 7.5]) lit.cyl(0.05, 0.06, 3.4, '#4a3040', [x, 1.7, -5.5])
      const bulbs = ['#ffe08a', '#ff7a6a', '#7ff0e0', '#ffe08a', '#ffb0e0']
      for (let x = -7.5, i = 0; x <= 7.5; x += 0.42, i++) { const sag = Math.abs(Math.sin((x + 7.5) / 5 * Math.PI)) * 0.45; bright.ball(0.055, bulbs[i % bulbs.length], [x, 3.38 - sag, -5.5]) }
      // the lifeguard's white chair, a ring buoy, and beach huts in a row
      for (const [dx, dz] of [[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]]) lit.cyl(0.04, 0.05, 2.2, '#f6f1e6', [-6.2 + dx, 1.1, -6.6 + dz], [dz * 0.25, 0, -dx * 0.25])
      lit.box(0.95, 0.08, 0.85, '#f6f1e6', [-6.2, 2.1, -6.6]); lit.box(0.95, 0.8, 0.08, '#f6f1e6', [-6.2, 2.5, -6.98]); lit.box(1.2, 0.06, 1.1, '#e8452c', [-6.2, 3.1, -6.6], [0.12, 0, 0])
      lit.add(new THREE.TorusGeometry(0.2, 0.07, 6, 16), '#e8452c', [-6.2, 1.35, -6.25]); bright.box(0.3, 0.3, 0.02, '#ffffff', [-6.2, 2.5, -6.93])
      const huts = ['#e8452c', '#2fd0c8', '#ffd23f', '#f2a0c0', '#6aa8ff']
      for (let i = 0; i < 5; i++) {
        const x = 2.2 + i * 1.75, c = huts[i]
        lit.box(1.5, 1.9, 1.3, '#f6f1e6', [x, 0.95, -8.2]); for (const s of [-0.5, 0, 0.5]) lit.box(0.22, 1.9, 0.02, c, [x + s, 0.95, -7.54])
        lit.add(new THREE.CylinderGeometry(0.02, 1.1, 0.8, 4), c, [x, 2.3, -8.2], [0, Math.PI / 4, 0]); lit.box(0.5, 1.1, 0.03, '#3a2a40', [x, 0.56, -7.53])
      }
      // piles going down into the water behind
      for (let x = -9; x <= 9; x += 3) lit.cyl(0.16, 0.18, 3, '#3a2a30', [x, -1.1, -9.6])
      // the big wheel, turning slowly, with a lamp in every car
      const wheel = new Batch(), lamps = new Batch(), R = 3.6
      wheel.add(new THREE.TorusGeometry(R, 0.07, 6, 48), '#f2e6da', [0, 0, 0]); wheel.add(new THREE.TorusGeometry(R * 0.55, 0.04, 6, 36), '#f2e6da', [0, 0, 0])
      for (let i = 0; i < 6; i++) wheel.box(R * 2, 0.05, 0.05, '#e8dccc', [0, 0, 0], [0, 0, i * Math.PI / 6])
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; wheel.box(0.42, 0.34, 0.3, huts[i % 5], [Math.cos(a) * R, Math.sin(a) * R - 0.22, 0]); lamps.ball(0.07, '#fff2c0', [Math.cos(a) * R, Math.sin(a) * R, 0.2]) }
      const group = new THREE.Group()
      group.add(wheel.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })), lamps.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })))
      group.position.set(-2.6, 4.6, -13); root.add(group)
      moving.push(dt => { group.rotation.z += 0.12 * dt })
      for (const s of [-1, 1]) lit.box(0.16, 5.2, 0.16, '#d8ccbc', [-2.6 + s * 1.3, 2.2, -13], [0, 0, s * 0.27])
    },
  },
  harbor: {
    crowd: ['#17314a', '#22405c', '#102438'],
    fog: ['#143452', 16, 46], hemi: ['#cfeaff', '#24405a', 1.35], key: ['#e8f4ff', 1.5, [3, 8, 4]], back: ['#4fffc4', 1.0], rim: '#7ffff0',
    motes: { color: '#ffffff', n: 150, vy: -0.8, vx: -0.5, size: 0.045 },
    sky(g, w, h, r) {
      sky(g, w, h, [[0, '#050b1f'], [0.6, '#10325a'], [0.82, '#3f7f96']])
      stars(g, w, h * 0.55, 420, r)
      g.globalCompositeOperation = 'lighter'
      for (const [y, col, amp, ph] of [[h * 0.24, '80,255,170', 70, 0], [h * 0.34, '90,190,255', 55, 2], [h * 0.18, '190,120,255', 40, 4]]) {
        for (let x = 0; x < w; x += 6) {
          const yy = y + Math.sin(x / 190 + ph) * amp + Math.sin(x / 57 + ph) * 14, len = 90 + Math.sin(x / 41 + ph * 3) * 50 + r() * 26
          const gr = g.createLinearGradient(0, yy - len, 0, yy + 14)
          gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(0.85, `rgba(${col},.2)`); gr.addColorStop(1, `rgba(${col},0)`)
          g.fillStyle = gr; g.fillRect(x, yy - len, 7, len + 14)
        }
      }
      g.globalCompositeOperation = 'source-over'
      ridge(g, w, h, r, h * 0.74, 60, '#31627f'); ridge(g, w, h, r, h * 0.8, 34, '#1d4360')
    },
    floor(g, w, h, r) {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5f93b4'); gr.addColorStop(1, '#a8d2e6')
      g.fillStyle = gr; g.fillRect(0, 0, w, h)
      for (let i = 0; i < 60; i++) glow(g, r() * w, r() * h, 20 + r() * 70, 'rgba(255,255,255,.18)')
      g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.5
      for (let i = 0; i < 34; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 5; j++) { x += (r() - 0.5) * 90; y += (r() - 0.5) * 50; g.lineTo(x, y) } g.stroke() }
      for (let i = 0; i < 24; i++) { g.fillStyle = 'rgba(30,80,120,.12)'; g.fillRect(r() * w, r() * h, 60 + r() * 160, 3) }
    },
    build(lit, bright, r) {
      for (let x = -9; x <= 9; x += 1.5) { lit.cyl(0.14, 0.16, 0.9, '#4b382c', [x, 0.3, -5.2]); lit.ball(0.19, '#eef8ff', [x, 0.78, -5.2], [1, 0.55, 1]) }
      for (let x = -8.25; x <= 8.25; x += 1.5) lit.box(1.45, 0.05, 0.05, '#c8b48a', [x, 0.58, -5.2], [0, 0, 0])
      for (let i = 0; i < 16; i++) {
        const x = -15 + i * 2 + r() * 2, z = -9 - r() * 9, s = 0.6 + r() * 1.5
        lit.add(new THREE.ConeGeometry(s, s * (0.8 + r()), 5), i % 3 ? '#bfe4f5' : '#e9f7ff', [x, s * 0.35 - 0.6, z], [0, r() * 3, (r() - 0.5) * 0.3])
      }
      // a moored ship and two cranes
      lit.box(7, 1.3, 1.5, '#7a2d35', [5.5, 0.3, -12]); lit.box(2.2, 1.2, 1.2, '#dfe8ee', [7, 1.55, -12]); lit.cyl(0.22, 0.25, 1.1, '#2a3440', [7.3, 2.6, -12])
      for (let i = 0; i < 6; i++) bright.box(0.16, 0.16, 0.02, '#ffd989', [6.2 + i * 0.32, 1.7, -11.38])
      for (const x of [-8, -3.5]) {
        lit.box(0.25, 5, 0.25, '#263a52', [x, 2, -13]); lit.box(3.4, 0.2, 0.2, '#263a52', [x + 1, 4.4, -13]); lit.cyl(0.015, 0.015, 1.8, '#0e1a28', [x + 2.4, 3.5, -13])
        bright.ball(0.09, '#ff5a5a', [x, 4.65, -13])
      }
      for (const x of [-5.6, 5.0]) { lit.cyl(0.05, 0.07, 2.1, '#22344a', [x, 1.05, -5.6]); bright.ball(0.17, '#ffe2a0', [x, 2.2, -5.6]) }
      for (const [x, z] of [[-7, -5.9], [-6.3, -6.1], [6.9, -6]]) { lit.box(0.65, 0.65, 0.65, '#6c5236', [x, 0.33, z], [0, r(), 0]); lit.ball(0.36, '#eef8ff', [x, 0.68, z], [1, 0.3, 1]) }
    },
  },
  garden: {
    crowd: ['#5a3a52', '#714a60', '#48304a'],
    fog: ['#f0a68c', 17, 50], hemi: ['#ffe9d0', '#5a4a52', 1.35], key: ['#ffdfae', 2.0, [-5, 6, 4]], back: ['#ffb6d2', 0.9], rim: '#ffd9a0',
    motes: { color: '#ffb6d0', n: 70, vy: -0.55, vx: 0.9, size: 0.065, solid: true },
    sky(g, w, h, r) {
      sky(g, w, h, [[0, '#4a5c9a'], [0.45, '#d98a9c'], [0.72, '#ffc48a'], [0.85, '#ffe6b8']])
      glow(g, w * 0.32, h * 0.6, 330, 'rgba(255,240,200,.85)'); g.fillStyle = '#fff5da'; g.beginPath(); g.arc(w * 0.32, h * 0.6, 74, 0, 7); g.fill()
      for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(255,235,225,.32)'; const x = r() * w, y = h * (0.12 + r() * 0.36); g.beginPath(); g.ellipse(x, y, 90 + r() * 150, 9 + r() * 14, 0, 0, 7); g.fill() }
      ridge(g, w, h, r, h * 0.73, 90, '#a0718f'); ridge(g, w, h, r, h * 0.8, 56, '#75516f'); ridge(g, w, h, r, h * 0.87, 30, '#4c3a52')
    },
    floor(g, w, h, r) {
      g.fillStyle = '#9a8478'; g.fillRect(0, 0, w, h)
      for (let y = 0, row = 0; y < h; y += 64, row++) for (let x = -64 * (row % 2); x < w; x += 128) {
        g.fillStyle = `hsl(20,${10 + r() * 8}%,${48 + r() * 12}%)`; g.fillRect(x + 3, y + 3, 122, 58)
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 3, y + 3, 122, 4)
      }
      g.strokeStyle = '#a23b3b'; g.lineWidth = 9; g.beginPath(); g.ellipse(w / 2, h * 0.6, w * 0.25, h * 0.25, 0, 0, 7); g.stroke()
      for (let i = 0; i < 320; i++) { g.fillStyle = 'rgba(255,183,208,.8)'; g.beginPath(); g.ellipse(r() * w, r() * h, 4, 2.4, r() * 3, 0, 7); g.fill() }
    },
    build(lit, bright, r) {
      // moon gate wall
      lit.add(new THREE.TorusGeometry(1.75, 0.24, 8, 36), '#b23a3a', [0, 1.45, -7.4])
      lit.add(new THREE.TorusGeometry(2.05, 0.08, 6, 36), '#e8c27a', [0, 1.45, -7.4])
      for (const s of [-1, 1]) {
        lit.box(5.4, 1.5, 0.35, '#e9d5bd', [s * 4.75, 0.75, -7.5]); lit.box(5.7, 0.14, 0.7, '#4a3550', [s * 4.8, 1.57, -7.5]); lit.box(5.5, 0.1, 0.42, '#b23a3a', [s * 4.75, 0.25, -7.45])
        lit.cyl(0.18, 0.2, 3.4, '#8e2f33', [s * 7.6, 1.7, -6.4]); lit.box(1.2, 0.2, 0.8, '#4a3550', [s * 7.6, 3.45, -6.4])
        for (const x of [2.6, 4.9]) {
          lit.cyl(0.18, 0.24, 0.16, '#6f6672', [s * x, 0.08, -5.4]); lit.cyl(0.08, 0.1, 0.6, '#8b818c', [s * x, 0.45, -5.4]); bright.box(0.3, 0.26, 0.3, '#ffd27a', [s * x, 0.88, -5.4]); lit.add(new THREE.ConeGeometry(0.34, 0.24, 4), '#5c5360', [s * x, 1.13, -5.4], [0, Math.PI / 4, 0])
        }
        // blossom trees
        const tx = s * 5.9, tz = -9.2
        lit.cyl(0.16, 0.34, 2.7, '#55382f', [tx, 1.3, tz], [0, 0, s * 0.12])
        for (let i = 0; i < 26; i++) lit.ball(0.4 + r() * 0.45, ['#ffaecb', '#ff8fb6', '#ffd0de'][i % 3], [tx + (r() - 0.5) * 3.6, 2.9 + (r() - 0.35) * 1.7, tz + (r() - 0.5) * 1.5], [1, 0.8, 1], 7)
      }
    },
  },
  foundry: {
    crowd: ['#24110f', '#341a14', '#1a0c0c'],
    fog: ['#2a0f0c', 15, 40], hemi: ['#ffb08a', '#2b1410', 1.1], key: ['#ffe0c0', 1.6, [2, 8, 5]], back: ['#ff6a1a', 1.6], rim: '#ff8a30',
    motes: { color: '#ffb040', n: 90, vy: 0.9, vx: 0.2, size: 0.035 },
    sky(g, w, h, r) {
      sky(g, w, h, [[0, '#0d0708'], [0.55, '#241010'], [0.82, '#6b2410'], [1, '#ff8a20']])
      for (let x = 60; x < w; x += 250) {
        g.fillStyle = '#ff9a3c'; g.fillRect(x, h * 0.2, 90, h * 0.36)
        glow(g, x + 45, h * 0.38, 190, 'rgba(255,130,40,.35)')
        g.fillStyle = '#1a0c0c'; for (let i = 1; i < 4; i++) g.fillRect(x + i * 22, h * 0.2, 6, h * 0.36); for (let i = 1; i < 6; i++) g.fillRect(x, h * (0.2 + i * 0.06), 90, 5)
      }
      for (let i = 0; i < 22; i++) { g.fillStyle = '#140909'; g.fillRect(r() * w, 0, 8 + r() * 26, h * (0.3 + r() * 0.6)) }
      skyline(g, w, h * 0.92, r, '#160a0a', null, 50, 190, 30)
    },
    floor(g, w, h, r) {
      g.fillStyle = '#383235'; g.fillRect(0, 0, w, h)
      for (let x = 0; x < w; x += 128) for (let y = 0; y < h; y += 128) {
        g.fillStyle = `hsl(10,6%,${18 + r() * 8}%)`; g.fillRect(x + 3, y + 3, 122, 122)
        g.fillStyle = '#6d6467'; for (const [dx, dy] of [[14, 14], [114, 14], [14, 114], [114, 114]]) { g.beginPath(); g.arc(x + dx, y + dy, 4, 0, 7); g.fill() }
        g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 4
        for (let i = 20; i < 110; i += 18) { g.beginPath(); g.moveTo(x + i, y + 30); g.lineTo(x + i + 10, y + 98); g.stroke() }
      }
      for (let x = 0; x < w; x += 64) { g.fillStyle = x % 128 ? '#1c1718' : '#e8a020'; g.beginPath(); g.moveTo(x, 8); g.lineTo(x + 64, 8); g.lineTo(x + 40, 30); g.lineTo(x - 24, 30); g.fill() }
      glow(g, w / 2, 0, w * 0.5, 'rgba(255,110,20,.4)')
    },
    build(lit, bright, r, root, moving) {
      bright.box(20, 0.06, 0.8, '#ff7a14', [0, -0.02, -5.6]); bright.box(20, 0.07, 0.25, '#ffd45a', [0, -0.015, -5.55])
      lit.box(20, 0.3, 0.2, '#4a4044', [0, 0.12, -5.05]); lit.box(20, 0.5, 0.3, '#3a3034', [0, 0.2, -6.15])
      for (const x of [-7.4, -2.6, 2.6, 7.4]) {
        lit.box(0.45, 5.5, 0.45, '#453a3e', [x, 2.6, -7.2]); for (let y = 0.5; y < 5; y += 0.7) { lit.box(0.6, 0.09, 0.6, '#2a2225', [x, y, -7.2]) }
      }
      lit.box(17, 0.4, 0.4, '#453a3e', [0, 4.2, -7.3])
      for (const y of [2.6, 3.0]) lit.cyl(0.14, 0.14, 18, y > 2.8 ? '#8a4b30' : '#5a5560', [0, y, -8], [0, 0, Math.PI / 2])
      for (const [x, y] of [[-4.8, 1.5], [4.8, 1.9]]) {
        lit.cyl(0.75, 0.9, 1.4, '#3a3236', [x, y - 0.8, -6.8], [0, 0, 0], 14); bright.cyl(0.66, 0.66, 0.05, '#ffb038', [x, y - 0.08, -6.8], [0, 0, 0], 14)
        lit.add(new THREE.TorusGeometry(0.76, 0.09, 6, 20), '#7a4630', [x, y - 0.1, -6.8], [Math.PI / 2, 0, 0])
      }
      const gearMat = new THREE.MeshLambertMaterial({ vertexColors: true })
      for (const [x, y, z, s, speed] of [[-1.3, 2.5, -9, 1.6, 0.25], [1.25, 3.3, -9.2, 1.05, -0.38], [6.2, 2.9, -9.5, 1.3, 0.2]]) {
        const b = new Batch()
        b.add(new THREE.TorusGeometry(s * 0.82, s * 0.16, 6, 28), '#6e4a38', [0, 0, 0])
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.box(s * 0.24, s * 0.26, 0.2, '#6e4a38', [Math.cos(a) * s * 1.04, Math.sin(a) * s * 1.04, 0], [0, 0, a]) }
        for (let i = 0; i < 3; i++) b.box(s * 1.6, s * 0.13, 0.14, '#54382c', [0, 0, 0], [0, 0, i * Math.PI / 3])
        b.cyl(s * 0.24, s * 0.24, 0.3, '#8a5c40', [0, 0, 0], [Math.PI / 2, 0, 0])
        const m = b.mesh(gearMat); m.position.set(x, y, z); root.add(m)
        moving.push(dt => { m.rotation.z += speed * dt })
      }
    },
  },
}

/** Onlookers along the back rail, in three groups that bob out of step and jump when something big lands. */
function crowd(colours, root, r) {
  const groups = colours.map((colour, k) => {
    const b = new Batch()
    for (let x = -9.4 + k * 0.27; x < 9.4; x += 0.8 + r() * 0.35) {
      const z = -5.75 - k * 0.42 - r() * 0.2, h = 0.5 + k * 0.17 + r() * 0.2
      b.add(new THREE.CylinderGeometry(0.13, 0.22, 0.6, 6), colour, [x, h - 0.12, z])
      b.ball(0.13, colour, [x, h + 0.32, z], [1, 1.1, 1], 7)
      if (r() < 0.3) for (const s of [-1, 1]) if (r() < 0.7) b.box(0.06, 0.4, 0.06, colour, [x + s * 0.2, h + 0.3, z], [0, 0, -s * 0.5])
    }
    const m = b.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }))
    root.add(m)
    return m
  })
  let t = 0, excitement = 0
  return {
    cheer(amount) { excitement = Math.min(1, Math.max(excitement, amount)) },
    update(dt) {
      t += dt
      excitement = Math.max(0, excitement - dt * 0.55)
      groups.forEach((m, k) => { m.position.y = Math.abs(Math.sin(t * (2.2 + excitement * 6) + k * 2.1)) * (0.025 + excitement * 0.2) })
    },
  }
}

/** Builds a stage into a scene. Returns { update(dt), cheer(0..1), rim, motes, key, follow(x), dispose() }. */
export function buildStage(id, scene, quality) {
  const def = DEF[id] || DEF.rooftop, root = new THREE.Group(), moving = [], r = rng(id.length * 7919 + id.charCodeAt(0))
  const big = quality.level >= 2
  const skyTex = canvas(big ? 2048 : 1024, big ? 1024 : 512, (g, w) => { const k = w / 2048; g.scale(k, k); def.sky(g, 2048, 1024, r) })
  const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(64, 32), new THREE.MeshBasicMaterial({ map: skyTex, fog: false, toneMapped: false }))
  skyMesh.position.set(0, 8.2, -24)
  root.add(skyMesh)

  const floorTex = canvas(big ? 1536 : 768, big ? 768 : 384, (g, w) => { const k = w / 1536; g.scale(k, k); def.floor(g, 1536, 768, r) })
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), new THREE.MeshLambertMaterial({ map: floorTex }))
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -0.7); floor.receiveShadow = true
  root.add(floor)

  const lit = new Batch(), bright = new Batch()
  lit.box(20, 1.2, 0.3, '#16101c', [0, -0.62, 4.4]) // front lip of the arena
  def.build(lit, bright, r, root, moving)
  const people = crowd(def.crowd, root, r)
  moving.push(people.update)
  root.add(lit.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })))
  root.add(bright.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })))

  const hemi = new THREE.HemisphereLight(def.hemi[0], def.hemi[1], def.hemi[2])
  const key = new THREE.DirectionalLight(def.key[0], def.key[1]); key.position.set(...def.key[2])
  const back = new THREE.DirectionalLight(def.back[0], def.back[1]); back.position.set(2, 3, -5)
  key.castShadow = quality.shadows
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 4, bottom: -2, near: 1, far: 20 })
  key.shadow.bias = -0.002
  root.add(hemi, key, key.target, back)
  scene.add(root)
  scene.fog = new THREE.Fog(def.fog[0], def.fog[1], def.fog[2])

  return {
    rim: def.rim, motes: def.motes, key, cheer: people.cheer,
    gloss: { rooftop: 0.2, harbor: 0.26, summit: 0.24, foundry: 0.12, pier: 0.14 }[id] || 0.08, // how mirror-like the floor is
    /** Keeps the shadow map over the fighters. */
    follow(x) { key.position.set(def.key[2][0] + x, def.key[2][1], def.key[2][2]); key.target.position.set(x, 0, 0) },
    update(dt) { for (const m of moving) m(dt) },
    dispose() {
      scene.remove(root)
      root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose() } })
      key.dispose()
    },
  }
}
