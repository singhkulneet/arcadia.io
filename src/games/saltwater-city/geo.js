import * as THREE from 'three'

const c = new THREE.Color()

/** Collects flat-shaded quads and boxes into one geometry with vertex colours. */
export class Builder {
  constructor(facade = false) {
    this.p = []; this.n = []; this.c = []; this.uv = []
    this.facade = facade
    if (facade) this.st = []
  }

  quad(a, b, cc, d, color, style = -1, uv) {
    const ux = cc[0] - a[0], uy = cc[1] - a[1], uz = cc[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2]
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx
    const l = Math.hypot(nx, ny, nz) || 1
    nx /= l; ny /= l; nz /= l
    c.set(color)
    const q = [a, b, cc, d]
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.p.push(q[i][0], q[i][1], q[i][2]); this.n.push(nx, ny, nz); this.c.push(c.r, c.g, c.b)
      this.uv.push(uv ? uv[i][0] : 0, uv ? uv[i][1] : 0)
      if (this.facade) this.st.push(style)
    }
  }

  /** A flat rectangle facing up. */
  flat(x0, z0, x1, z1, y, color) { this.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], color) }

  /** Axis-aligned box. With a style, the four walls carry window coordinates in metres. */
  box(x0, y0, z0, x1, y1, z1, color, style = -1, top) {
    const h = y1 - y0
    const wall = (ax, az, bx, bz) => {
      const w = Math.hypot(bx - ax, bz - az)
      this.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], color, style, [[0, y0], [w, y0], [w, y0 + h], [0, y0 + h]])
    }
    wall(x0, z1, x1, z1); wall(x1, z1, x1, z0); wall(x1, z0, x0, z0); wall(x0, z0, x0, z1)
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], top ?? color)
  }

  build() {
    if (!this.p.length) return null
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    if (this.facade) {
      g.setAttribute('aFacade', new THREE.Float32BufferAttribute(this.uv, 2))
      g.setAttribute('aStyle', new THREE.Float32BufferAttribute(this.st, 1))
    }
    g.computeBoundingSphere()
    return g
  }
}

/** Merges ready-made geometries, painting each with one colour. parts: [geometry, color] */
export function paint(parts) {
  const pos = [], nor = [], col = []
  for (const [geometry, color] of parts) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array)
    c.set(color)
    for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b)
    if (g !== geometry) g.dispose()
    geometry.dispose()
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return out
}

export const boxAt = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)

/** A soft round dot used for glows. */
export function glowTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64
  const g = cv.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.35, 'rgba(255,255,255,.45)'); grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(cv)
}
