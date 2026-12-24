// Run by hand, with network: node src/games/contrail-atlas/tools/fetch-terrain.mjs [place ids]
// Downloads open elevation tiles (Terrain Tiles on AWS, "terrarium" encoding) for each place in places.js and writes
// one small module per place into ../land/, plus a dot map of the world's land. The game never touches the network.
import { inflateSync, deflateRawSync } from 'node:zlib'
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PLACES, INNER_KM, OUTER_KM } from '../places.js'

const here = dirname(fileURLToPath(import.meta.url)), out = resolve(here, '../land'), cache = '/tmp/contrail-tiles'
mkdirSync(cache, { recursive: true })
const INNER_N = 224, OUTER_N = 160

function png(buf) { // 8-bit RGB or RGBA, not interlaced: all these tiles are
  let p = 8, w = 0, h = 0, ch = 3; const idat = []
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len)
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ch = d[9] === 6 ? 4 : 3; if (d[8] !== 8 || (d[9] !== 2 && d[9] !== 6) || d[12]) throw new Error('unexpected png') }
    if (type === 'IDAT') idat.push(d)
    p += 12 + len
  }
  const raw = inflateSync(Buffer.concat(idat)), row = w * ch, px = new Uint8Array(w * h * ch)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], s = y * (row + 1) + 1, o = y * row
    for (let i = 0; i < row; i++) {
      const a = i >= ch ? px[o + i - ch] : 0, b = y ? px[o + i - row] : 0, c = y && i >= ch ? px[o + i - row - ch] : 0
      let v = raw[s + i]
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1
      else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c }
      px[o + i] = v
    }
  }
  const m = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) m[i] = px[i * ch] * 256 + px[i * ch + 1] + px[i * ch + 2] / 256 - 32768
  return m
}

const tiles = new Map()
async function tile(z, x, y) {
  const n = 1 << z; x = ((x % n) + n) % n; y = Math.max(0, Math.min(n - 1, y))
  const key = `${z}-${x}-${y}`
  if (tiles.has(key)) return tiles.get(key)
  const file = `${cache}/${key}.png`
  if (!existsSync(file)) {
    const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`)
    if (!r.ok) throw new Error(`tile ${key}: ${r.status}`)
    writeFileSync(file, Buffer.from(await r.arrayBuffer()))
  }
  const m = png(readFileSync(file)); tiles.set(key, m); return m
}
async function px(z, X, Y) { const t = await tile(z, Math.floor(X / 256), Math.floor(Y / 256)); return t[(Math.max(0, Math.min((256 << z) - 1, Y)) & 255) * 256 + (((X % (256 << z)) + (256 << z)) & 255)] }
async function height(z, lat, lon) {
  const s = 256 << z, X = (lon + 180) / 360 * s - 0.5, r = lat * Math.PI / 180, Y = (1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * s - 0.5
  const x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0
  const a = await px(z, x0, y0), b = await px(z, x0 + 1, y0), c = await px(z, x0, y0 + 1), d = await px(z, x0 + 1, y0 + 1)
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
}

/** A square grid of heights, north row first, west column first. */
async function grid(place, km, n, z) {
  const dLat = km / 111.32, dLon = km / (111.32 * Math.cos(place.lat * Math.PI / 180)), h = new Float32Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = await height(z, place.lat + (0.5 - j / (n - 1)) * dLat, place.lon + (i / (n - 1) - 0.5) * dLon)
  return h
}

/** Lakes: level patches above the sea. Returns a 0/1 mask. */
function lakes(h, n, least) {
  const flat = new Uint8Array(n * n), mask = new Uint8Array(n * n), seen = new Uint8Array(n * n)
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i, v = h[k]; flat[k] = v > 0.5 && Math.abs(h[k - 1] - v) < 0.06 && Math.abs(h[k + 1] - v) < 0.06 && Math.abs(h[k - n] - v) < 0.06 && Math.abs(h[k + n] - v) < 0.06 ? 1 : 0 }
  for (let k = 0; k < n * n; k++) {
    if (!flat[k] || seen[k]) continue
    const stack = [k], part = []; seen[k] = 1
    while (stack.length) { const c = stack.pop(); part.push(c); for (const d of [-1, 1, -n, n]) { const e = c + d; if (e >= 0 && e < n * n && flat[e] && !seen[e]) { seen[e] = 1; stack.push(e) } } }
    if (part.length >= least) for (const c of part) { mask[c] = 1; for (const d of [-1, 1, -n, n]) if (c + d >= 0 && c + d < n * n && Math.abs(h[c + d] - h[c]) < 0.06) mask[c + d] = 1 }
  }
  return mask
}

function pack(h, n, lakeLeast) {
  let lo = Infinity, hi = -Infinity
  for (let i = 0; i < h.length; i++) { if (h[i] <= 0) h[i] = Math.max(-240, Math.min(h[i], -3)); lo = Math.min(lo, h[i]); hi = Math.max(hi, h[i]) }
  const mask = lakes(h, n, lakeLeast)
  const step = hi - lo < 1200 ? 1 : hi - lo < 3600 ? 2 : 4
  const q = new Int32Array(n * n); for (let i = 0; i < q.length; i++) q[i] = Math.round((h[i] - lo) / step)
  const bytes = new Uint8Array(n * n * 2 + Math.ceil(n * n / 8))
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, a = i ? q[k - 1] : 0, b = j ? q[k - n] : 0, c = i && j ? q[k - n - 1] : 0
    const r = q[k] - (i && j ? a + b - c : i ? a : b), zz = r < 0 ? -r * 2 - 1 : r * 2 // zigzag, then low and high bytes apart
    bytes[k] = zz & 255; bytes[n * n + k] = zz >> 8
    if (mask[k]) bytes[n * n * 2 + (k >> 3)] |= 1 << (k & 7)
  }
  return { n, lo: Math.round(lo * 100) / 100, step, data: deflateRawSync(bytes, { level: 9 }).toString('base64'), lakes: mask.reduce((a, b) => a + b, 0) }
}

const want = process.argv.slice(2)
for (const place of PLACES) {
  if (want.length && !want.includes(place.id)) continue
  const inner = pack(await grid(place, INNER_KM, INNER_N, 9), INNER_N, 10)
  const outer = pack(await grid(place, OUTER_KM, OUTER_N, 6), OUTER_N, 4)
  const text = `// Made by tools/fetch-terrain.mjs. Elevation: Terrain Tiles on AWS (Mapzen; SRTM, GMTED2010, ETOPO1 and others).\nexport default ${JSON.stringify({ inner, outer })}\n`
  writeFileSync(`${out}/${place.id}.js`, text)
  console.log(place.id, (text.length / 1024).toFixed(1) + ' KB', 'lakes', inner.lakes, outer.lakes, 'range', inner.lo, inner.step)
}

if (!want.length || want.includes('world')) { // a dot map of the world: one bit per 2 degrees, land or not
  const W = 180, H = 75, bits = new Uint8Array(Math.ceil(W * H / 8)) // 84N to 66S
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let land = 0; for (const [a, b] of [[0.5, 0.5], [1.5, 0.5], [0.5, 1.5], [1.5, 1.5]]) if (await height(3, 84 - j * 2 - b, -180 + i * 2 + a) > 0) land++; if (land >= 2) bits[(j * W + i) >> 3] |= 1 << ((j * W + i) & 7) }
  writeFileSync(`${out}/world.js`, `// Made by tools/fetch-terrain.mjs: where there is land, one bit per two degrees, from 84 north, 180 west.\nexport default ${JSON.stringify({ w: W, h: H, top: 84, data: Buffer.from(bits).toString('base64') })}\n`)
}
