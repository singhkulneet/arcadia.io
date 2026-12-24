// Brasswake's four battlegrounds, each built from boxes by a few helpers. Every map is the same from both ends:
// what is placed inside half() also appears turned half a circle around the middle. Pure data, runs in node.

function builder(hx, hz) {
  const m = { hx, hz, boxes: [], spawns: [[], []], flags: [], buys: [], perks: [], lamps: [], trees: [] }
  let mirror = false
  const B = {
    m,
    half(f) { mirror = true; f(); mirror = false },
    /** A box centred on x z, w wide (x), d deep (z), from height y up by h. */
    box(x, z, w, d, y, h, mat, o = {}) {
      const one = (x, z) => m.boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: y, y1: y + h, mat, tint: o.tint || '', shape: o.shape || 'box', solid: o.solid !== false, glow: o.glow || 0 })
      one(x, z); if (mirror) one(-x, -z)
    },
    /** A wall from one point to another along x or z, with openings: [distance from start, width, bottom, top]. */
    wall(xa, za, xb, zb, h, mat, open = [], o = {}) {
      const y = o.y || 0, t = o.t || 0.5, alongX = za === zb, len = alongX ? xb - xa : zb - za
      const piece = (a, b, y0, y1) => { if (b - a < 0.05 || y1 - y0 < 0.05) return; const c = (a + b) / 2; if (alongX) B.box(xa + c, za, b - a, t, y + y0, y1 - y0, mat, o); else B.box(xa, za + c, t, b - a, y + y0, y1 - y0, mat, o) }
      let at = alongX ? -t / 2 : -t / 2
      const end = len + t / 2
      for (const [s, wd, y0 = 0, y1 = 2.3] of [...open].sort((p, q) => p[0] - q[0])) { piece(at, s, 0, h); piece(s, s + wd, 0, y0); piece(s, s + wd, y1, h); at = s + wd }
      piece(at, end, 0, h)
    },
    /** Four walls around a centre. open: { n, s, e, w } lists of openings measured from the west or north end. */
    room(x, z, w, d, h, mat, open = {}, o = {}) {
      const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2
      B.wall(x0, z0, x1, z0, h, mat, open.n, o); B.wall(x0, z1, x1, z1, h, mat, open.s, o)
      B.wall(x0, z0, x0, z1, h, mat, open.w, o); B.wall(x1, z0, x1, z1, h, mat, open.e, o)
      if (o.roof) B.box(x, z, w + 0.9, d + 0.9, (o.y || 0) + h, 0.3, o.roof)
    },
    /** Stairs starting at x z and climbing towards dir ('+x', '-x', '+z', '-z') to topY. */
    stairs(x, z, dir, width, topY, mat, y0 = 0) {
      const n = Math.round((topY - y0) / 0.25), sx = dir === '+x' ? 1 : dir === '-x' ? -1 : 0, sz = dir === '+z' ? 1 : dir === '-z' ? -1 : 0
      for (let i = 0; i < n; i++) B.box(x + sx * (i * 0.5 + 0.25), z + sz * (i * 0.5 + 0.25), sx ? 0.5 : width, sx ? width : 0.5, y0, (i + 1) * 0.25, mat)
    },
    container(x, z, alongX, tint, levels = 1) { for (let i = 0; i < levels; i++) B.box(x, z, alongX ? 6 : 2.5, alongX ? 2.5 : 6, i * 2.6, 2.6, 'container', { tint: Array.isArray(tint) ? tint[i % tint.length] : tint, shape: 'container' }) },
    crate(x, z, s = 1, y = 0) { B.box(x, z, s, s, y, s * 0.82, 'crate', { shape: 'crate' }) },
    drum(x, z, tint = '#b8432f') { B.box(x, z, 0.7, 0.7, 0, 1, 'metal', { tint, shape: 'cyl' }) },
    spawn(x, z) { m.spawns[0].push({ x, y: 0, z }); m.spawns[1].push({ x: -x, y: 0, z: -z }) },
    flag(x, z) { m.flags = [{ x, y: 0, z }, { x: -x, y: 0, z: -z }] },
    buy(x, z, w) { m.buys.push({ x, z, w }) },
    perk(x, z, id) { m.perks.push({ x, z, id }) },
    lamp(x, z, y = 4, color = '#ffd9a0') { m.lamps.push({ x, y, z, color }); if (mirror) m.lamps.push({ x: -x, y, z: -z, color }) },
    tree(x, z, s = 1) { B.box(x, z, 0.8 * s, 0.8 * s, 0, 5 * s, 'bark', { shape: 'cyl' }); m.trees.push({ x, z, s }); if (mirror) m.trees.push({ x: -x, z: -z, s }) },
  }
  return B
}

function finish(B, info) {
  const m = Object.assign(B.m, info)
  // the dead climb out of the ground along the fence
  m.zspawns = []
  for (let x = -m.hx + 2; x <= m.hx - 2; x += 5) m.zspawns.push({ x, z: -m.hz + 1.5 }, { x, z: m.hz - 1.5 })
  for (let z = -m.hz + 6; z <= m.hz - 6; z += 5) m.zspawns.push({ x: -m.hx + 1.5, z }, { x: m.hx - 1.5, z })
  return m
}

// ---- Dry Dock: a container yard at dusk, with a gantry walkway over the middle

function dryDock() {
  const B = builder(30, 20), R = '#b5462f', U = '#2f6fa8', G = '#3f8a5a', Y = '#c99a2e', W = '#c9c4b8', T = '#2f8f8f'
  B.half(() => {
    // home: a dispatch hut and barriers
    B.room(-26, 0, 5, 7, 3, 'plaster', { e: [[2.4, 2.2]], n: [[1.2, 1.6, 1, 2.1]], s: [[1.2, 1.6, 1, 2.1]] }, { roof: 'metal', tint: '#c9b79a' })
    B.box(-20.5, -3.5, 0.6, 3.5, 0, 1.1, 'concrete'); B.box(-20.5, 3.5, 0.6, 3.5, 0, 1.1, 'concrete')
    B.container(-17, -9, true, R); B.container(-17, 9, true, [U, Y], 2)
    B.container(-22, -15, false, G); B.container(-12, -15.5, true, [Y, R], 2); B.container(-11, 14.5, true, T)
    B.container(-10.5, -3.5, false, [U, W], 2); B.container(-10.5, 4.5, false, Y)
    B.container(-4.5, -10, true, [G, R], 2); B.container(-4.5, 10, true, U); B.container(-4, 16.5, true, W)
    B.crate(-14.5, 0.5, 1.2); B.crate(-13.4, -0.4); B.crate(-6.5, 0.8, 1.2); B.crate(-6.2, -0.6); B.crate(-7, -15); B.crate(-16, 14.4, 1.2); B.crate(-24, 11); B.crate(-24.9, 11.8, 1.2)
    B.crate(-2.4, -4.5, 1.2); B.crate(-19, -12.5)
    B.drum(-15, -5); B.drum(-15.8, -5.3, '#2f6fa8'); B.drum(-8, 8.5); B.drum(-25, -9); B.drum(-1.6, 12.6, '#c99a2e')
    B.box(-21, 15.5, 1.5, 3, 0, 1.9, 'metal', { tint: '#d6a21e', shape: 'truck' }) // a yard tractor
    // gantry: stairs at each end, a walkway across
    B.stairs(0, -14, '+z', 2.2, 2.75, 'metal')
    B.box(-1.2, -7.6, 0.5, 0.5, 0, 2.5, 'metal', { tint: '#d6a21e' }); B.box(1.2, -7.6, 0.5, 0.5, 0, 2.5, 'metal', { tint: '#d6a21e' })
    B.box(-1.4, -3.5, 0.2, 6, 2.75, 1, 'metal', { tint: '#d6a21e' })
    B.spawn(-28, -6); B.spawn(-28, 6); B.spawn(-27, -13); B.spawn(-27, 13); B.spawn(-25.5, -18); B.spawn(-25.5, 18); B.spawn(-22.5, 0); B.spawn(-19, 6)
    B.lamp(-18, 0, 6); B.lamp(-8, -18, 6); B.lamp(-8, 18.5, 6); B.lamp(0, 0, 6.5)
  })
  B.box(0, 0, 3.2, 17, 2.45, 0.3, 'metal', { tint: '#d6a21e' })
  B.box(0, 0, 3.6, 1.2, 6.2, 1.2, 'metal', { tint: '#d6a21e', solid: false }); B.box(0, 0, 1.4, 44, 7.4, 1, 'metal', { tint: '#d6a21e', solid: false }) // crane beam overhead
  B.box(0, -21.2, 1, 1, 0, 8, 'metal', { tint: '#d6a21e', solid: false }); B.box(0, 21.2, 1, 1, 0, 8, 'metal', { tint: '#d6a21e', solid: false })
  B.flag(-23, 0)
  // far off: a ship, stacked boxes, cranes
  const far = (x, z, w, d, h, mat, tint, y = 0) => B.box(x, z, w, d, y, h, mat, { tint, solid: false })
  far(0, -40, 90, 12, 9, 'metal', '#27303a'); far(-20, -40, 14, 9, 9, 'plaster', '#d9d4c6', 9); far(-20, -40, 6, 5, 4, 'plaster', '#b33b2a', 18); far(16, -39, 40, 8, 5.2, 'container', '#8a4a3a', 9)
  for (let i = 0; i < 9; i++) far(-44 + i * 11, 30 + (i % 2) * 4, 6, 2.5 + (i % 3) * 2.5, 2.6 * (1 + (i * 7) % 4), 'container', [R, U, G, Y, W, T][i % 6])
  for (const x of [-46, 46]) for (let i = 0; i < 5; i++) far(x + (i % 2) * 5 * Math.sign(-x), -16 + i * 9, 2.5, 6, 2.6 * (1 + (i * 5) % 3), 'container', [U, R, Y, G, W][i])
  for (const [x, z] of [[-38, -30], [30, -31], [44, 20]]) { far(x, z, 2, 2, 24, 'metal', '#b33b2a'); far(x + 6, z, 16, 1.6, 1.6, 'metal', '#b33b2a', 22) }
  B.buy(-12, 19.3, 'wasp'); B.buy(12, -19.3, 'kestrel'); B.buy(-29.3, 9, 'hod'); B.buy(29.3, -9, 'orrin'); B.buy(-3, -19.3, 'anvil'); B.buy(3, 19.3, 'needle'); B.buy(8, 0.6, 'gavel'); B.buy(-8, -0.6, 'tallow')
  B.perk(-19, 18.6, 'iron'); B.perk(19, -18.6, 'quick'); B.perk(-28.6, -17, 'hot'); B.perk(28.6, 17, 'wind')
  return finish(B, {
    id: 'drydock', name: 'Dry Dock', text: 'A container yard at dusk. Three lanes, and a gantry walkway that sees all of them.', ground: 'asphalt', fence: 'concrete', crate: { x: 5.5, z: 2.5 }, bench: { x: -5.5, z: -2.5 },
    sky: { top: '#2a2f5a', mid: '#c8623f', low: '#ffbf7a', sun: [-0.55, 0.32, -0.6], sunColor: '#ffb070', light: 2.6, amb: ['#8fa0ff', '#5a3a2a', 0.85], fog: ['#c98a66', 0.0105], weather: 'dust' },
  })
}

// ---- Saltworks: a desert market town at noon, with rooftops over the square

function saltworks() {
  const B = builder(28, 22), P = '#e2cfa6', Q = '#d9b98a', S = '#c9a070'
  B.half(() => {
    // a two-floor house on the north-west of the square, with a balcony window over it
    B.room(-13, -12, 9, 9, 3, 'plaster', { e: [[5.5, 1.8]], s: [[1.2, 1.8], [5.5, 1.6, 1, 2.1]], n: [[3.5, 1.6, 1, 2.1]] }, { tint: P })
    B.room(-13, -12, 9, 9, 2.6, 'plaster', { e: [[1.5, 2.2, 0.9, 2.1], [5.5, 2, 0.9, 2.1]], s: [[3.5, 2.2, 0.9, 2.1]] }, { tint: P, y: 3, roof: 'plaster' })
    B.box(-11.725, -12, 5.95, 8.5, 2.75, 0.25, 'wood'); B.box(-15.975, -15.625, 2.55, 1.25, 2.75, 0.25, 'wood')
    B.stairs(-15.975, -9.5, '-z', 2.5, 2.75, 'wood')
    // a low workshop on the south-west
    B.room(-13.5, 11.5, 8, 8, 3.2, 'plaster', { e: [[3, 1.8]], n: [[4.5, 1.8]], w: [[3, 2, 1, 2.1]], s: [[2.5, 2, 1, 2.1]] }, { tint: Q, roof: 'plaster' })
    B.box(-15.5, 13.5, 2.4, 0.9, 0, 0.9, 'wood'); B.crate(-11, 14)
    // market stalls, with cloth roofs
    for (const [x, z, c] of [[-5.5, -5.5, '#b5462f'], [-5.5, 5.5, '#2f6fa8']]) { B.box(x, z, 2.6, 1, 0, 0.9, 'wood'); B.box(x, z, 3.4, 2.6, 2.3, 0.12, 'cloth', { tint: c }); for (const [a, b] of [[-1.5, -1.1], [1.5, -1.1], [-1.5, 1.1], [1.5, 1.1]]) B.box(x + a, z + b, 0.14, 0.14, 0, 2.3, 'wood', { solid: false }) }
    // the gate at home and its walls
    B.box(-19.5, -3.4, 1.2, 1.2, 0, 4, 'plaster', { tint: S }); B.box(-19.5, 3.4, 1.2, 1.2, 0, 4, 'plaster', { tint: S }); B.box(-19.5, 0, 1.2, 8, 4, 1, 'plaster', { tint: S })
    B.wall(-19.5, -10, -19.5, -4, 2.4, 'plaster', [[2, 1.6, 1, 2.4]], { tint: S }); B.wall(-19.5, 4, -19.5, 7, 2.4, 'plaster', [], { tint: S })
    B.box(-24, -5, 3, 0.6, 0, 1.1, 'sandbag'); B.box(-24, 5, 3, 0.6, 0, 1.1, 'sandbag'); B.box(-22, 14, 0.6, 3, 0, 1.1, 'sandbag')
    // a shed on the north flank and odds and ends
    B.room(0, -17.5, 7, 5, 2.8, 'brick', { w: [[1.6, 1.8]], e: [[1.6, 1.8]], s: [[2.5, 2, 1, 2]] }, { roof: 'metal', tint: '#b98a6a' })
    B.crate(-8, -19.5, 1.2); B.crate(-6.9, -19.8); B.crate(-20, 19, 1.2); B.crate(-3, 12); B.crate(-3.5, 13.1, 1.2); B.crate(-9, 0.5); B.crate(-22.5, -16)
    B.drum(-7.5, 17.5, '#3a7a8a'); B.drum(-8.3, 17.9, '#3a7a8a'); B.drum(-17.5, -18.5); B.drum(-2.6, -8, '#c99a2e')
    B.box(-9, 19.5, 5, 0.5, 0, 1.6, 'plaster', { tint: S }); B.box(-25, 18, 0.5, 4, 0, 1.6, 'plaster', { tint: S })
    B.box(-4.5, 19.6, 1.8, 3.6, 0, 1.5, 'metal', { tint: '#8a8f7a', shape: 'truck' })
    B.tree(-20.5, 10, 0.9); B.tree(-8.5, 8.6, 0.8)
    B.spawn(-26, -3); B.spawn(-26, 3); B.spawn(-25.5, -11); B.spawn(-25.5, 11); B.spawn(-22, -19); B.spawn(-24, 20); B.spawn(-22, 0); B.spawn(-21.5, 8)
    B.lamp(-18, -9, 4.4); B.lamp(-7, 0, 4.5); B.lamp(-13, 5, 4.4); B.lamp(-3, -14.5, 3.6)
  })
  // the well in the middle
  B.box(0, 0, 3, 3, 0, 0.9, 'brick', { tint: '#c9b79a', shape: 'cyl' }); B.box(0, 0, 0.5, 0.5, 0.9, 2.2, 'wood'); B.box(0, 0, 3.4, 3.4, 3.1, 0.2, 'wood', { solid: false })
  B.flag(-17, 0)
  const far = (x, z, w, d, h, tint, y = 0, mat = 'plaster') => B.box(x, z, w, d, y, h, mat, { tint, solid: false })
  for (let i = 0; i < 12; i++) { const a = i * 0.56, x = Math.cos(a) * (46 + (i % 3) * 8), z = Math.sin(a * 1.9 + 1) * 34; if (Math.abs(x) > 33 || Math.abs(z) > 27) { far(x, z, 9 + (i % 4) * 3, 8 + (i % 3) * 3, 4 + (i * 5) % 7, [P, Q, S][i % 3]); if (i % 3 === 0) far(x + 2, z, 3, 3, 4, S, 4 + (i * 5) % 7) } }
  far(-36, -32, 4, 4, 16, P); far(-36, -32, 5.4, 5.4, 1, S, 16); far(38, 30, 4, 4, 13, Q); far(38, 30, 5.4, 5.4, 1, S, 13)
  for (const [x, z, s] of [[60, -50, 30], [-70, 40, 38], [10, 72, 34], [-30, -76, 40]]) far(x, z, s * 2, s * 1.4, s * 0.45, '#c99a70', 0, 'rock')
  B.buy(-17.9, -12, 'tallow'); B.buy(17.9, 12, 'kestrel'); B.buy(-9.3, 11.5, 'hod'); B.buy(9.3, -11.5, 'orrin'); B.buy(-2, -15.4, 'wasp'); B.buy(2, 15.4, 'anvil'); B.buy(-27.3, 14, 'needle'); B.buy(27.3, -14, 'gavel')
  B.perk(-11.5, -8.4, 'iron'); B.perk(11.5, 8.4, 'quick'); B.perk(-27.4, -19, 'hot'); B.perk(27.4, 19, 'wind')
  return finish(B, {
    id: 'saltworks', name: 'Saltworks', text: 'A market town under a white sun. Fight through houses, over rooftops and across the square.', ground: 'sand', fence: 'plaster', crate: { x: 3, z: -3.4 }, bench: { x: -3, z: 3.4 },
    sky: { top: '#2f7fd6', mid: '#9fd0f0', low: '#f4e6c4', sun: [0.35, 0.82, 0.3], sunColor: '#fff4dc', light: 3.1, amb: ['#bfe0ff', '#b89a6a', 1.05], fog: ['#e6d6b4', 0.0075], weather: 'dust' },
  })
}

// ---- Coldframe: a polar research station, half indoors

function coldframe() {
  const B = builder(26, 20), W = '#dfe6ea', O = '#e0782a', D = '#5a6670'
  B.half(() => {
    // the lab: west half of one long building, joined to its twin through the middle hall
    B.wall(-10, -7, 0, -7, 3.2, 'panel', [[2.5, 1.8], [6, 2, 1, 2.1]], { tint: W }); B.wall(-10, 7, 0, 7, 3.2, 'panel', [[1, 2, 1, 2.1], [6.5, 1.8]], { tint: W })
    B.wall(-10, -7, -10, 7, 3.2, 'panel', [[2, 2, 1, 2.1], [6, 2], [10, 2, 1, 2.1]], { tint: W })
    B.wall(-4, -7, -4, 7, 3.2, 'panel', [[2, 1.8], [10, 1.8]], { tint: D }) // inner wall: side room and hall
    B.box(-5, 0, 10.5, 14.9, 3.2, 0.3, 'panel', { tint: '#c9d2d8' })
    B.box(-7, -3.5, 1, 3, 0, 0.95, 'metal', { tint: '#aab4bc' }); B.box(-7.5, 4, 2, 0.8, 0, 2, 'metal', { tint: '#39424a', glow: 0.5 }); B.box(-1.5, -4.6, 0.9, 2.4, 0, 0.95, 'metal', { tint: '#aab4bc' }); B.box(-1.5, 4.6, 0.8, 2, 0, 2, 'metal', { tint: '#39424a', glow: 0.5 })
    // a raised loading dock on the south side, with its own steps
    B.box(-14, 16, 8, 4, 0, 1, 'concrete'); B.stairs(-8, 16, '-x', 3, 1, 'concrete'); B.stairs(-14, 12, '+z', 3, 1, 'concrete')
    B.crate(-16, 16.5, 1.2, 1); B.crate(-12.5, 17, 1, 1)
    // home shelter, open to the east
    B.wall(-24.5, -3.5, -20.5, -3.5, 2.8, 'panel', [], { tint: O }); B.wall(-24.5, 3.5, -20.5, 3.5, 2.8, 'panel', [], { tint: O }); B.wall(-24.5, -3.5, -24.5, 3.5, 2.8, 'panel', [[2.5, 2, 1, 2]], { tint: O })
    B.box(-22.5, 0, 5, 8, 2.8, 0.3, 'panel', { tint: '#c9d2d8' })
    // fuel tanks, a snow tractor, rocks and drifts
    B.box(-15.5, -12.5, 3, 3, 0, 3.4, 'metal', { tint: '#d9dde0', shape: 'cyl' }); B.box(-19.5, -12.5, 3, 3, 0, 3.4, 'metal', { tint: O, shape: 'cyl' })
    B.box(-16.5, 5, 2.4, 4.6, 0, 2.2, 'metal', { tint: O, shape: 'truck' })
    for (const [x, z, s, h] of [[-13, -17, 2.6, 1.6], [-21, 11, 2.2, 1.3], [-5, -12, 2, 1.2], [-9.5, 11, 1.8, 1], [-22, -17.5, 3, 2], [-3.5, 15.5, 2.4, 1.4], [-18.5, -4.5, 1.6, 1]]) B.box(x, z, s, s, 0, h, 'rock', { shape: 'rock', tint: '#aeb9c4' })
    B.crate(-13.5, -6); B.crate(-13.8, -4.8, 1.2); B.crate(-7.5, -11.5, 1.2); B.crate(-12.5, 9.5); B.crate(-2, 10.5, 1.2); B.crate(-1, 11.4)
    B.drum(-17, -9.6, O); B.drum(-11.6, 3.5, '#39608a'); B.drum(-23, 7.5, O)
    B.box(-8, -16.5, 0.5, 5, 0, 1.2, 'concrete'); B.box(-18, 17.5, 0.5, 3, 0, 1.2, 'concrete')
    B.spawn(-24, -8); B.spawn(-24, 8); B.spawn(-23, -14); B.spawn(-23.5, 15); B.spawn(-19.5, 0); B.spawn(-20.5, -8); B.spawn(-20, 9); B.spawn(-22.5, 1.5)
    B.lamp(-12, 0, 4.2, '#bfe6ff'); B.lamp(-7, 0, 2.9, '#dff4ff'); B.lamp(-17, -15, 4.6, '#bfe6ff'); B.lamp(-14, 12, 4.6, '#bfe6ff'); B.lamp(-2, 0, 2.9, '#dff4ff')
  })
  B.box(0, 0, 1.6, 1.6, 0, 1.1, 'metal', { tint: '#39424a', glow: 0.6 }) // the core sampler in the hall
  B.flag(-21.5, 0)
  const far = (x, z, w, d, h, tint, y = 0, mat = 'rock') => B.box(x, z, w, d, y, h, mat, { tint, solid: false })
  for (const [x, z, s, h] of [[-60, -40, 50, 26], [0, -66, 70, 34], [62, -30, 46, 22], [70, 40, 50, 30], [-10, 70, 80, 24], [-70, 30, 44, 28]]) far(x, z, s, s * 0.8, h, '#c9d6e2')
  far(-17, -30, 1, 1, 22, '#b33b2a', 0, 'metal'); far(-17, -30, 5, 0.4, 0.4, '#b33b2a', 16, 'metal'); far(-17, -30, 3, 0.4, 0.4, '#b33b2a', 20, 'metal')
  for (let i = 0; i < 5; i++) far(34 + (i % 2) * 6, -14 + i * 8, 5, 6, 3, [W, O][i % 2], 0, 'panel')
  far(-36, 4, 8, 14, 3.4, W, 0, 'panel'); far(-36, 4, 3, 3, 3, O, 3.4, 'panel')
  B.buy(-9.4, -1, 'wasp'); B.buy(9.4, 1, 'kestrel'); B.buy(-25.3, -11, 'hod'); B.buy(25.3, 11, 'orrin'); B.buy(-4, 19.4, 'tallow'); B.buy(4, -19.4, 'anvil'); B.buy(-12, -19.4, 'needle'); B.buy(12, 19.4, 'gavel')
  B.perk(-3.4, 2.5, 'iron'); B.perk(3.4, -2.5, 'quick'); B.perk(-25.4, 18.5, 'hot'); B.perk(25.4, -18.5, 'wind')
  return finish(B, {
    id: 'coldframe', name: 'Coldframe', text: 'A research station on the ice. Tight rooms in the middle, open snow all around.', ground: 'snow', fence: 'panel', crate: { x: 2.2, z: 3.6 }, bench: { x: -2.2, z: -3.6 },
    sky: { top: '#3a5a8a', mid: '#9fbfdc', low: '#e8f2fa', sun: [0.5, 0.36, -0.55], sunColor: '#dfeeff', light: 2.5, amb: ['#cfe4ff', '#8a9ab0', 1.15], fog: ['#cfdfee', 0.014], weather: 'snow' },
  })
}

// ---- Sunken Steps: a stepped ruin in the jungle

function sunkenSteps() {
  const B = builder(28, 22), M = '#8f9a7a', N = '#7a8468'
  // the pyramid: three terraces
  B.box(0, 0, 16, 16, 0, 1, 'stone', { tint: M }); B.box(0, 0, 10, 10, 1, 1, 'stone', { tint: N }); B.box(0, 0, 5, 5, 2, 1, 'stone', { tint: M })
  B.half(() => {
    B.stairs(-10, 0, '+x', 3.5, 1, 'stone'); B.stairs(0, -10, '+z', 3.5, 1, 'stone')
    B.stairs(-7, 0, '+x', 3, 2, 'stone', 1); B.stairs(0, -7, '+z', 3, 2, 'stone', 1)
    B.stairs(-4.5, 0, '+x', 2.4, 3, 'stone', 2); B.stairs(0, -4.5, '+z', 2.4, 3, 'stone', 2)
    B.box(-2, -2, 0.8, 0.8, 3, 1.3, 'stone', { shape: 'cyl', tint: N }); B.box(-2, 2, 0.8, 0.8, 3, 1.3, 'stone', { shape: 'cyl', tint: N })
    B.box(-7, -7, 1.2, 1.2, 1, 2.6, 'stone', { shape: 'cyl', tint: N }); B.box(-7, 7, 1.2, 1.2, 1, 1.2, 'stone', { shape: 'cyl', tint: N })
    // broken walls and fallen columns around it
    B.wall(-15, -13, -15, -5, 2.6, 'stone', [[3, 1.8], [6, 1.4, 1.1, 2.6]], { tint: M }); B.wall(-15, 4, -15, 9, 1.4, 'stone', [], { tint: M })
    B.wall(-12, -15.5, -5, -15.5, 2.4, 'stone', [[2.5, 1.6, 1.1, 2.4]], { tint: N }); B.wall(-11, 15, -6, 15, 1.2, 'stone', [], { tint: N })
    B.box(-11.5, 11.5, 1, 5, 0, 1, 'stone', { shape: 'cylx', tint: N }); B.box(-19, -15, 4.5, 1, 0, 1, 'stone', { shape: 'cylz', tint: N })
    B.box(-12, 3, 1, 1, 0, 3.8, 'stone', { shape: 'cyl', tint: M }); B.box(-12, -3, 1, 1, 0, 2.2, 'stone', { shape: 'cyl', tint: M })
    // a shrine on the north-west, open to the south and east
    B.wall(-21.5, -19, -16, -19, 3, 'stone', [], { tint: N }); B.wall(-21.5, -19, -21.5, -13.5, 3, 'stone', [[2, 1.8, 1, 2.2]], { tint: N }); B.box(-18.75, -16.25, 6.4, 6.4, 3, 0.35, 'stone', { tint: M })
    B.box(-16.2, -13.7, 0.8, 0.8, 0, 3, 'stone', { shape: 'cyl', tint: N })
    // a causeway along the south-west edge
    B.box(-17, 19.5, 12, 3, 0, 1, 'stone', { tint: N }); B.stairs(-9, 19.5, '-x', 2.6, 1, 'stone'); B.stairs(-17, 16, '+z', 3, 1, 'stone'); B.box(-20, 19.3, 3, 0.5, 1, 1, 'stone', { tint: M })
    // home: a gate of two stones
    B.box(-22, -3.2, 1.4, 1.4, 0, 3.6, 'stone', { tint: M }); B.box(-22, 3.2, 1.4, 1.4, 0, 3.6, 'stone', { tint: M }); B.box(-22, 0, 1.4, 7.8, 3.6, 0.9, 'stone', { tint: N })
    B.box(-24.5, -7, 3.5, 0.7, 0, 1.1, 'stone', { tint: N }); B.box(-24.5, 7, 3.5, 0.7, 0, 1.1, 'stone', { tint: N })
    for (const [x, z, s, h] of [[-18, 6, 2, 1.2], [-24, 13, 2.6, 1.7], [-6, -19.5, 2.2, 1.3], [-4, 17.5, 1.8, 1.1], [-25.5, -11, 2, 1.4]]) B.box(x, z, s, s, 0, h, 'rock', { shape: 'rock', tint: '#6f7a66' })
    for (const [x, z, s] of [[-19, 11.5, 1], [-25.5, -17, 1.2], [-9, -19.6, 0.9], [-13.5, -9.5, 0.8], [-24.5, 3.6, 0.8], [-2.5, 20.2, 1.1], [-17.5, 0, 0.7]]) B.tree(x, z, s)
    B.crate(-18.5, -8); B.crate(-9, 12.5, 1.2); B.crate(-13.5, 18.6, 1, 1)
    B.spawn(-26, -4); B.spawn(-26, 4); B.spawn(-25.5, -14); B.spawn(-26, 10); B.spawn(-24, 0); B.spawn(-21, -10); B.spawn(-21.5, 8.5); B.spawn(-24, 18)
    B.lamp(-12, 0, 4.4, '#ffb060'); B.lamp(-18.7, -16, 2.6, '#ffb060'); B.lamp(-16, 16, 3.4, '#ffb060'); B.lamp(-2, -2, 4.6, '#ffb060')
  })
  B.box(0, 0, 1.1, 1.1, 3, 0.9, 'stone', { shape: 'cyl', tint: '#5a5448', glow: 1 }) // the fire bowl on top
  B.flag(-19.5, 0)
  const far = (x, z, w, d, h, tint, y = 0, mat = 'rock') => B.box(x, z, w, d, y, h, mat, { tint, solid: false })
  for (const [x, z, s, h] of [[-64, -44, 50, 30], [10, -70, 70, 40], [66, -20, 44, 34], [60, 50, 56, 28], [-20, 72, 70, 32], [-72, 20, 40, 36]]) far(x, z, s, s * 0.8, h, '#3f6a4a')
  far(0, -34, 14, 6, 8, M, 0, 'stone'); far(0, -34, 8, 5, 5, N, 8, 'stone'); far(-40, 6, 5, 16, 6, N, 0, 'stone'); far(40, -8, 5, 12, 9, M, 0, 'stone')
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 34 + (i * 13) % 14, x = Math.cos(a) * r * 1.15, z = Math.sin(a) * r; if (Math.abs(x) > 30 || Math.abs(z) > 24) B.m.trees.push({ x, z, s: 1.2 + (i % 4) * 0.35, far: true }) }
  B.buy(-14.4, -9, 'wasp'); B.buy(14.4, 9, 'kestrel'); B.buy(-27.3, -8, 'hod'); B.buy(27.3, 8, 'orrin'); B.buy(-8, -14.9, 'tallow'); B.buy(8, 14.9, 'anvil'); B.buy(-3, 21.3, 'needle'); B.buy(3, -21.3, 'gavel')
  B.perk(-20.9, -16.5, 'iron'); B.perk(20.9, 16.5, 'quick'); B.perk(-27.4, 20, 'hot'); B.perk(27.4, -20, 'wind')
  return finish(B, {
    id: 'sunken', name: 'Sunken Steps', text: 'A stepped ruin swallowed by jungle. Whoever holds the top sees everything, and is seen by everyone.', ground: 'moss', fence: 'stone', crate: { x: 6.5, z: 3.4, y: 1 }, bench: { x: -6.5, z: -3.4, y: 1 },
    sky: { top: '#1f5a6a', mid: '#7fbf9a', low: '#e6e8b0', sun: [-0.4, 0.55, 0.5], sunColor: '#fff0c0', light: 2.7, amb: ['#bfe8d0', '#4a5a3a', 0.95], fog: ['#a9c9a0', 0.013], weather: 'spores' },
  })
}

let made = null
/** The maps, built once. */
export function maps() { return made || (made = [dryDock(), saltworks(), coldframe(), sunkenSteps()]) }
export const mapById = id => maps().find(m => m.id === id) || maps()[0]
