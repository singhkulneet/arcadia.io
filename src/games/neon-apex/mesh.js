// Vertex builder. Layout (floats): position 3, normal 3, colour 3, material, mirror height, u, v.
export const STRIDE = 13;
export const MAT = { LIT: 0, WINDOWS: 1, GLOW: 2, ROAD: 3, PAINT: 4, GLASS: 5, GROUND: 6, TAIL: 7, SCREEN: 8 };

export class Mesh {
  constructor() { this.d = []; this.base = 0; }
  get count() { return this.d.length / STRIDE; }
  v(p, n, c, mat, u = 0, v = 0) { this.d.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], mat, this.base, u, v); }
  tri(a, b, c, col, mat) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1;
    const n = [nx / l, ny / l, nz / l];
    this.v(a, n, col, mat); this.v(b, n, col, mat); this.v(c, n, col, mat);
  }
  // Corners in order around the face; uv is one pair per corner when given.
  quad(a, b, c, d, col, mat, uv) {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1;
    const n = [nx / l, ny / l, nz / l];
    const q = [a, b, c, d];
    for (const i of [0, 1, 2, 0, 2, 3]) this.v(q[i], n, col, mat, uv ? uv[i][0] : 0, uv ? uv[i][1] : 0);
  }
  // Box standing on y0, centred at (cx,cz), rotated by heading h. w is across, len is along the heading.
  box(cx, y0, cz, h, w, height, len, col, mat, opts = {}) {
    const fx = Math.sin(h), fz = Math.cos(h), rx = -fz, rz = fx;
    const at = (a, y, b) => [cx + rx * a + fx * b, y0 + y, cz + rz * a + fz * b];
    const x = w / 2, z = len / 2, t = opts.taper == null ? 1 : opts.taper;
    const p = [at(-x, 0, -z), at(x, 0, -z), at(x, 0, z), at(-x, 0, z),
      at(-x * t, height, -z * t), at(x * t, height, -z * t), at(x * t, height, z * t), at(-x * t, height, z * t)];
    const face = (a, b, c, d, width) => this.quad(p[a], p[b], p[c], p[d], col, mat, [[0, 0], [width, 0], [width, height], [0, height]]);
    face(1, 0, 4, 5, w); face(2, 1, 5, 6, len); face(3, 2, 6, 7, w); face(0, 3, 7, 4, len);
    if (!opts.open) this.quad(p[4], p[7], p[6], p[5], opts.top || col, opts.top ? MAT.LIT : (mat === MAT.WINDOWS ? MAT.LIT : mat));
  }
  array() { return new Float32Array(this.d); }
}
