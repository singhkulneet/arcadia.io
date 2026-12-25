// The six fighters: jointed models built in code, and the poses that bring them to life.
import * as THREE from 'three'
import { Builder, litMaterial, outlineMaterial, sphere, capsule, box, cone, cyl, torus, rock, seeded, mix, rgb } from './gfx.js'

const PI = Math.PI
// Where the joints sit, in model units. A normal fighter stands about 2 units tall.
const DIMS = {
  tamsin: { hip: 0.8, torso: 0.52, sh: 0.3, legW: 0.17, thigh: 0.38, shin: 0.4, upper: 0.32, fore: 0.3 },
  gruff: { hip: 0.72, torso: 0.66, sh: 0.56, legW: 0.3, thigh: 0.34, shin: 0.36, upper: 0.42, fore: 0.44 },
  zibby: { hip: 0.66, torso: 0.42, sh: 0.34, legW: 0.22, thigh: 0.34, shin: 0.3, upper: 0.3, fore: 0.28 },
  ember: { hip: 0.86, torso: 0.5, sh: 0.34, legW: 0.14, thigh: 0.28, shin: 0.26, upper: 0.32, fore: 0.28 },
  marrow: { hip: 0.68, torso: 0.56, sh: 0.48, legW: 0.34, thigh: 0.34, shin: 0.34, upper: 0.34, fore: 0.3 },
  volt: { hip: 0.82, torso: 0.48, sh: 0.36, legW: 0.19, thigh: 0.34, shin: 0.38, upper: 0.3, fore: 0.3 },
  juniper: { hip: 0.86, torso: 0.54, sh: 0.3, legW: 0.16, thigh: 0.42, shin: 0.42, upper: 0.34, fore: 0.32 },
  bulwark: { hip: 0.7, torso: 0.72, sh: 0.6, legW: 0.34, thigh: 0.32, shin: 0.36, upper: 0.4, fore: 0.42 },
  inkwell: { hip: 0.68, torso: 0.46, sh: 0.34, legW: 0.22, thigh: 0.34, shin: 0.32, upper: 0.34, fore: 0.32 },
  rook: { hip: 1.0, torso: 0.6, sh: 0.34, legW: 0.17, thigh: 0.5, shin: 0.48, upper: 0.38, fore: 0.36 },
  nim: { hip: 0.76, torso: 0.44, sh: 0.26, legW: 0.13, thigh: 0.36, shin: 0.38, upper: 0.32, fore: 0.3 },
  kestra: { hip: 0.86, torso: 0.52, sh: 0.3, legW: 0.15, thigh: 0.42, shin: 0.42, upper: 0.33, fore: 0.31 },
  hobb: { hip: 0.66, torso: 0.68, sh: 0.56, legW: 0.3, thigh: 0.3, shin: 0.34, upper: 0.38, fore: 0.38 },
  orla: { hip: 0.82, torso: 0.52, sh: 0.3, legW: 0.17, thigh: 0.4, shin: 0.4, upper: 0.32, fore: 0.3 },
  tock: { hip: 0.78, torso: 0.56, sh: 0.4, legW: 0.19, thigh: 0.36, shin: 0.4, upper: 0.34, fore: 0.32 },
  bracken: { hip: 0.74, torso: 0.6, sh: 0.44, legW: 0.24, thigh: 0.34, shin: 0.36, upper: 0.38, fore: 0.36 },
  linnet: { hip: 0.82, torso: 0.46, sh: 0.28, legW: 0.15, thigh: 0.42, shin: 0.42, upper: 0.32, fore: 0.3 },
  vesper: { hip: 0.74, torso: 0.56, sh: 0.36, legW: 0.17, thigh: 0.36, shin: 0.34, upper: 0.34, fore: 0.32 },
  fennel: { hip: 0.88, torso: 0.54, sh: 0.34, legW: 0.19, thigh: 0.42, shin: 0.44, upper: 0.34, fore: 0.32 },
}
// Second colourway, for doubles.
const ALT = { bracken: '#8a6ac9', linnet: '#6ac9e8', vesper: '#e8b23c', kestra: '#c86ae8', hobb: '#6a8ac9', orla: '#6ad49a', tock: '#4f7fe0', fennel: '#e8955a', juniper: '#d85a8a', bulwark: '#2f9c6a', inkwell: '#5ab8ff', rook: '#5a7ae8', nim: '#ffc4a0', tamsin: '#36c5d6', gruff: '#b98ad8', zibby: '#f2a33c', ember: '#74d4ff', marrow: '#4f7fe0', volt: '#ff8a5c' }

function parts(id, alt, baseColor) {
  const main = alt ? ALT[id] : baseColor, dark = mix(main, '#14102a', 0.55), pale = mix(main, '#ffffff', 0.55)
  const B = () => new Builder()
  const d = DIMS[id]
  const P = { torso: B(), head: B(), hips: B(), thighF: B(), thighB: B(), shinF: B(), shinB: B(), upperF: B(), upperB: B(), foreF: B(), foreB: B() }
  const both = fn => { fn(P.thighF, P.shinF, P.upperF, P.foreF, 1); fn(P.thighB, P.shinB, P.upperB, P.foreB, -1) }
  const limb = (b, r, len, color, o) => b.add(capsule(r, Math.max(0.02, len - r), 10), color, { p: [0, -len / 2, 0], ...o })
  const eyes = (b, y, x, z, r, iris = '#1d1b33', white = '#ffffff') => {
    for (const s of [-1, 1]) {
      b.add(sphere(r, 12, 9), white, { p: [x, y, s * z], s: [0.55, 1.1, 0.85], glow: 0.45 })
      b.add(sphere(r * 0.62, 10, 8), iris, { p: [x + r * 0.42, y - r * 0.04, s * z * 0.97], s: [0.5, 1.15, 0.85] })
      b.add(sphere(r * 0.2, 8, 6), '#ffffff', { p: [x + r * 0.74, y + r * 0.3, s * z * 0.97 + 0.02], glow: 1 })
    }
  }
  if (id === 'tamsin') {
    const skin = '#f2b48c', hair = '#5a2b3f', cloth = '#2f3a63'
    P.torso.add(capsule(0.22, 0.2, 14), main, { p: [0, 0.27, 0], s: [0.95, 1, 1.08], shade: 0.25 })
    P.torso.add(torus(0.2, 0.055, 8, 18), '#fff3df', { p: [0.01, 0.5, 0], r: [PI / 2, 0, 0] })
    P.torso.add(box(0.06, 0.4, 0.05), '#fff3df', { p: [0.21, 0.27, 0] })
    P.torso.add(box(0.14, 0.24, 0.34), '#8a5a3c', { p: [-0.23, 0.28, 0] })
    P.hips.add(sphere(0.2), cloth, { p: [0, 0.02, 0], s: [1, 0.8, 1.1] })
    P.hips.add(torus(0.19, 0.04), '#ffd45a', { p: [0, 0.1, 0], r: [PI / 2, 0, 0] })
    P.head.add(sphere(0.32, 20, 16), skin, { p: [0, 0.32, 0] })
    P.head.add(sphere(0.35, 18, 12), hair, { p: [-0.06, 0.4, 0], s: [1, 0.92, 1.03] })
    for (const [x, y, z, s] of [[0.2, 0.62, 0.08, 1], [0.24, 0.55, -0.14, 0.85], [-0.34, 0.3, 0, 1.3], [-0.3, 0.5, 0.18, 1], [-0.3, 0.5, -0.18, 1]]) P.head.add(sphere(0.13 * s), hair, { p: [x, y, z], s: [1.2, 0.8, 1] })
    P.head.add(torus(0.33, 0.045, 8, 26), '#3b2a22', { p: [-0.02, 0.5, 0], r: [PI / 2, 0.14, 0] })
    for (const s of [-1, 1]) { P.head.add(torus(0.085, 0.028), '#ffd45a', { p: [0.3, 0.54, s * 0.11], r: [0, PI / 2, 0] }); P.head.add(sphere(0.07), '#9ff0ff', { p: [0.29, 0.54, s * 0.11], s: [0.4, 1, 1], glow: 0.6 }) }
    eyes(P.head, 0.33, 0.27, 0.12, 0.085, '#2a6f86')
    P.head.add(sphere(0.035), '#d98d6c', { p: [0.33, 0.24, 0] })
    both((th, sh, up, fo) => {
      limb(th, 0.11, d.thigh, cloth); limb(sh, 0.09, d.shin - 0.06, cloth)
      sh.add(capsule(0.11, 0.12), '#8a4b32', { p: [0.04, -d.shin + 0.07, 0], r: [0, 0, PI / 2], shade: 0.3 })
      sh.add(torus(0.1, 0.035), '#fff3df', { p: [0, -d.shin * 0.6, 0], r: [PI / 2, 0, 0] })
      limb(up, 0.09, d.upper, main); limb(fo, 0.075, d.fore - 0.04, skin)
      fo.add(sphere(0.1), '#8a4b32', { p: [0, -d.fore, 0] })
    })
    // The kite-blade.
    P.foreF.add(new THREE.OctahedronGeometry(0.3), '#e9fbff', { p: [0.12, -d.fore - 0.08, 0], s: [1.5, 0.42, 0.1], glow: 0.35, flat: true })
    P.foreF.add(new THREE.OctahedronGeometry(0.16), main, { p: [0.12, -d.fore - 0.08, 0], s: [1.4, 0.5, 0.3], glow: 0.3, flat: true })
  } else if (id === 'gruff') {
    const r = seeded(7), stone = alt ? '#8d86a8' : '#8b8f95', stone2 = mix(stone, '#2b2440', 0.35), moss = main
    P.torso.add(rock(0.48, 1, r, 0.14), stone, { p: [0, 0.38, 0], s: [0.95, 0.95, 1.12], flat: true, shade: 0.3 })
    P.torso.add(rock(0.3, 1, r, 0.2), moss, { p: [-0.14, 0.72, 0.18], s: [1.2, 0.55, 1.1], flat: true })
    P.torso.add(rock(0.28, 1, r, 0.2), moss, { p: [-0.18, 0.68, -0.26], s: [1.1, 0.6, 1], flat: true })
    P.torso.add(new THREE.OctahedronGeometry(0.13), '#7dffe0', { p: [0.45, 0.4, 0], s: [0.7, 1.3, 1], glow: 1, flat: true })
    for (let i = 0; i < 9; i++) P.torso.add(cone(0.03, 0.22, 5), '#b9e37c', { p: [-0.1 - r() * 0.25, 0.86, (r() - 0.5) * 0.8], r: [(r() - 0.5) * 0.7, 0, r() * 0.5], sway: y => y * 0.4 })
    P.hips.add(rock(0.3, 1, r), stone2, { s: [1, 0.7, 1.2], flat: true })
    P.head.add(rock(0.27, 1, r, 0.12), stone, { p: [0.14, 0.16, 0], flat: true })
    P.head.add(box(0.14, 0.09, 0.42), stone2, { p: [0.34, 0.25, 0] })
    for (const s of [-1, 1]) P.head.add(sphere(0.05), '#d9fff4', { p: [0.39, 0.16, s * 0.1], glow: 1 })
    P.head.add(rock(0.17, 0, r), moss, { p: [0.06, 0.4, 0], s: [1.3, 0.55, 1.3], flat: true })
    P.head.add(cyl(0.015, 0.02, 0.22), '#6b4a2e', { p: [0, 0.54, 0.08] }); P.head.add(sphere(0.07, 8, 6), '#ff8fc0', { p: [0, 0.66, 0.08], glow: 0.3 })
    both((th, sh, up, fo, s) => {
      th.add(rock(0.19, 0, r), stone2, { p: [0, -d.thigh / 2, 0], s: [1, 1.3, 1], flat: true })
      sh.add(rock(0.22, 1, r), stone, { p: [0.04, -d.shin + 0.12, 0], s: [1.15, 0.9, 1], flat: true })
      up.add(rock(0.24, 1, r), s > 0 ? stone : stone2, { p: [0, -0.02, 0], flat: true })
      up.add(rock(0.14, 0, r), stone2, { p: [0, -d.upper * 0.75, 0], s: [1, 1.4, 1], flat: true })
      up.add(rock(0.16, 0, r), moss, { p: [-0.02, 0.17, 0], s: [1.2, 0.5, 1.2], flat: true })
      fo.add(rock(0.3, 1, r, 0.14), stone, { p: [0, -d.fore + 0.04, 0], s: [1.1, 1.05, 1], flat: true, shade: 0.2 })
      fo.add(torus(0.17, 0.035, 5, 12), '#7dffe0', { p: [0, -d.fore * 0.4, 0], r: [PI / 2, 0, 0], glow: 0.9 })
    })
  } else if (id === 'zibby') {
    const skin = main, belly = '#fff0b8', suit = '#c4573f'
    P.torso.add(sphere(0.3, 18, 14), skin, { p: [0, 0.22, 0], s: [0.92, 1, 1.02], shade: 0.2 })
    P.torso.add(sphere(0.24, 14, 12), belly, { p: [0.11, 0.18, 0], s: [0.8, 1, 0.95] })
    P.torso.add(cyl(0.3, 0.31, 0.16, 16), suit, { p: [0, 0.08, 0] })
    for (const s of [-1, 1]) P.torso.add(box(0.04, 0.34, 0.07), suit, { p: [0.26, 0.28, s * 0.14], r: [0, 0, 0.22] })
    P.torso.add(sphere(0.045), '#ffd45a', { p: [0.3, 0.15, 0], glow: 0.4 })
    P.hips.add(sphere(0.23), suit, { s: [1, 0.75, 1.15] })
    P.head.add(sphere(0.34, 20, 14), skin, { p: [0.04, 0.24, 0], s: [1.05, 0.72, 1.22] })
    P.head.add(sphere(0.3, 16, 8), belly, { p: [0.09, 0.14, 0], s: [1.03, 0.4, 1.18] })
    for (const s of [-1, 1]) P.head.add(sphere(0.17), skin, { p: [0.08, 0.46, s * 0.22] })
    eyes(P.head, 0.49, 0.2, 0.22, 0.12)
    P.head.add(torus(0.2, 0.012, 5, 16), '#4a2a35', { p: [0.3, 0.22, 0], r: [PI / 2, 0.25, -PI / 2], s: [0.8, 1.1, 1] })
    for (const s of [-1, 1]) P.head.add(sphere(0.05), '#ff9aa8', { p: [0.32, 0.22, s * 0.27], s: [0.4, 0.7, 1] })
    both((th, sh, up, fo) => {
      limb(th, 0.11, d.thigh, skin); limb(sh, 0.08, d.shin - 0.1, skin)
      for (let i = 0; i < 3; i++) sh.add(torus(0.1, 0.026, 6, 14), '#d7dee8', { p: [0, -d.shin + 0.12 + i * 0.07, 0], r: [PI / 2 + 0.12, 0, 0], glow: 0.15 })
      sh.add(box(0.3, 0.09, 0.22), '#ff6a4d', { p: [0.07, -d.shin + 0.03, 0] })
      limb(up, 0.08, d.upper, skin); limb(fo, 0.065, d.fore, skin)
      for (const z of [-0.07, 0, 0.07]) fo.add(sphere(0.055), skin, { p: [0.04, -d.fore - 0.04, z] })
    })
    P.torso.add(cyl(0.1, 0.1, 0.34), '#7a8698', { p: [-0.3, 0.3, 0] })
    P.torso.add(torus(0.11, 0.03), '#ffd45a', { p: [-0.3, 0.42, 0], r: [PI / 2, 0, 0] })
  } else if (id === 'ember') {
    const brass = '#7a5230', robe = alt ? '#2c5c8f' : '#7a2f56', flame = main, core = '#fff6c8'
    P.torso.add(cyl(0.16, 0.36, 0.66, 16), robe, { p: [0, 0.16, 0], shade: 0.4 })
    P.torso.add(torus(0.34, 0.035, 8, 24), '#ffcf66', { p: [0, -0.16, 0], r: [PI / 2, 0, 0], glow: 0.3 })
    P.torso.add(torus(0.18, 0.05), '#ffcf66', { p: [0, 0.47, 0], r: [PI / 2, 0, 0] })
    P.torso.add(sphere(0.08), flame, { p: [0.24, 0.26, 0], s: [0.6, 1, 1], glow: 1 })
    P.hips.add(cone(0.26, 0.42, 14), robe, { p: [0, -0.14, 0], r: [PI, 0, 0], shade: -0.3 })
    // Lantern head with the flame inside its cage.
    P.head.add(cyl(0.2, 0.26, 0.08, 8), brass, { p: [0, 0.08, 0] })
    P.head.add(sphere(0.24, 16, 12), flame, { p: [0, 0.36, 0], s: [1, 1.15, 1], glow: 1 })
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; P.head.add(cyl(0.022, 0.022, 0.52, 6), brass, { p: [Math.cos(a) * 0.27, 0.36, Math.sin(a) * 0.27] }) }
    P.head.add(cyl(0.3, 0.3, 0.05, 8), brass, { p: [0, 0.62, 0] })
    P.head.add(cone(0.34, 0.24, 8), brass, { p: [0, 0.76, 0], flat: true })
    P.head.add(torus(0.08, 0.022), brass, { p: [0, 0.93, 0] })
    for (const s of [-1, 1]) P.head.add(sphere(0.055), '#3a1224', { p: [0.235, 0.38, s * 0.09], s: [0.5, 1.5, 1], glow: 1 })
    both((th, sh, up, fo) => {
      limb(th, 0.07, d.thigh, robe); sh.add(cone(0.09, 0.3, 8), flame, { p: [0, -d.shin / 2, 0], r: [PI, 0, 0], glow: 0.85 })
      limb(up, 0.085, d.upper, robe)
      fo.add(cyl(0.07, 0.12, 0.2, 10), robe, { p: [0, -0.1, 0] })
      fo.add(sphere(0.12), flame, { p: [0, -d.fore, 0], glow: 1 }); fo.add(sphere(0.06), core, { p: [0.05, -d.fore, 0.06], glow: 1 })
      fo.add(cone(0.07, 0.2, 8), flame, { p: [-0.03, -d.fore + 0.14, 0], r: [0, 0, 0.3], glow: 1 })
    })
  } else if (id === 'marrow') {
    const shell = main, belly = '#ffd7b0', navy = '#27305a'
    P.torso.add(sphere(0.42, 20, 14), shell, { p: [0, 0.3, 0], s: [0.9, 0.78, 1.22], shade: 0.3 })
    P.torso.add(sphere(0.33, 14, 10), belly, { p: [0.14, 0.24, 0], s: [0.8, 0.75, 1.15] })
    for (const s of [-1, 1]) for (const [y, x] of [[0.5, -0.1], [0.36, -0.3]]) P.torso.add(cone(0.06, 0.16, 6), dark, { p: [x, y + 0.08, s * 0.36], r: [s * 0.6, 0, 0.7] })
    P.torso.add(torus(0.36, 0.05, 6, 24), navy, { p: [0, 0.1, 0], r: [PI / 2, 0, 0], s: [0.95, 1.22, 1] })
    P.torso.add(sphere(0.06), '#ffd45a', { p: [0.36, 0.1, 0], glow: 0.4 })
    P.hips.add(sphere(0.26), navy, { s: [1, 0.7, 1.3] })
    for (const s of [-1, 1]) { P.head.add(cyl(0.045, 0.06, 0.28), shell, { p: [0.14, 0.2, s * 0.14] }) }
    eyes(P.head, 0.37, 0.17, 0.14, 0.1)
    P.head.add(sphere(0.25, 14, 8), navy, { p: [-0.02, 0.52, 0], s: [1.1, 0.5, 1.5] })
    P.head.add(cyl(0.15, 0.18, 0.18, 12), navy, { p: [-0.04, 0.63, 0] })
    P.head.add(torus(0.26, 0.022, 5, 20), '#ffd45a', { p: [0, 0.5, 0], r: [PI / 2, 0, 0], s: [1.1, 1.45, 1] })
    P.head.add(sphere(0.05), '#fff3df', { p: [0.15, 0.63, 0], glow: 0.3 })
    both((th, sh, up, fo, s) => {
      limb(th, 0.1, d.thigh, shell); limb(sh, 0.085, d.shin - 0.08, shell)
      sh.add(cone(0.12, 0.3, 7), dark, { p: [0.08, -d.shin + 0.07, 0], r: [0, 0, -1.9] })
      limb(up, 0.1, d.upper, shell); limb(fo, 0.09, d.fore, shell)
      if (s > 0) { // the big claw
        fo.add(sphere(0.29, 14, 12), shell, { p: [0.02, -d.fore - 0.12, 0], s: [1, 1.15, 0.8], shade: -0.2 })
        fo.add(cone(0.16, 0.48, 10), shell, { p: [0.15, -d.fore - 0.46, 0], r: [PI, 0, 0.18] })
        fo.add(cone(0.1, 0.36, 10), belly, { p: [-0.16, -d.fore - 0.4, 0], r: [PI, 0, -0.34] })
        fo.add(torus(0.13, 0.035), '#ffd45a', { p: [0, -d.fore + 0.08, 0], r: [PI / 2, 0, 0] })
      } else {
        fo.add(sphere(0.13), shell, { p: [0, -d.fore - 0.03, 0] })
        fo.add(box(0.62, 0.07, 0.04), '#e8f4ff', { p: [0.34, -d.fore - 0.04, 0], r: [0, 0, 0.12], glow: 0.3 })
        fo.add(torus(0.1, 0.022), '#ffd45a', { p: [0.04, -d.fore - 0.04, 0], r: [0, PI / 2, 0] })
      }
    })
  } else if (id === 'volt') {
    const hull = '#eef3fb', joint = '#4a5272', glow = alt ? '#ffc46b' : '#8ff4ff'
    P.torso.add(sphere(0.3, 18, 14), hull, { p: [0, 0.26, 0], s: [0.92, 1.05, 1], shade: 0.25 })
    P.torso.add(torus(0.29, 0.045, 8, 26), main, { p: [0, 0.2, 0], r: [PI / 2, 0, 0] })
    P.torso.add(sphere(0.1), glow, { p: [0.25, 0.32, 0], s: [0.6, 1, 1], glow: 1 })
    for (const [x, y, z, s] of [[-0.3, 0.38, 0.1, 1], [-0.34, 0.28, -0.14, 0.9], [-0.42, 0.42, -0.02, 0.8]]) P.torso.add(sphere(0.17 * s), '#8c9bd0', { p: [x, y, z] })
    P.hips.add(sphere(0.17), joint, { s: [1, 0.8, 1.2] })
    P.head.add(sphere(0.34, 22, 16), hull, { p: [0, 0.3, 0], s: [1, 0.92, 1.04] })
    P.head.add(sphere(0.27, 18, 12), '#141a3a', { p: [0.11, 0.3, 0], s: [0.95, 0.72, 1.03] })
    for (const s of [-1, 1]) {
      P.head.add(capsule(0.04, 0.07), glow, { p: [0.36, 0.32, s * 0.11], glow: 1 })
      P.head.add(cyl(0.12, 0.12, 0.09, 14), main, { p: [-0.02, 0.3, s * 0.34], r: [PI / 2, 0, 0] })
    }
    P.head.add(cyl(0.018, 0.018, 0.26, 6), joint, { p: [-0.06, 0.7, 0], r: [0, 0, 0.3] })
    P.head.add(sphere(0.065), '#ffe566', { p: [-0.12, 0.83, 0], glow: 1 })
    both((th, sh, up, fo) => {
      limb(th, 0.075, d.thigh, joint)
      sh.add(cyl(0.08, 0.14, d.shin - 0.06, 12), hull, { p: [0, -d.shin / 2, 0] })
      sh.add(cyl(0.16, 0.16, 0.08, 14), main, { p: [0.04, -d.shin + 0.04, 0] })
      sh.add(cyl(0.09, 0.09, 0.03, 12), glow, { p: [0.04, -d.shin - 0.01, 0], glow: 1 })
      up.add(sphere(0.11), main, {}); limb(up, 0.055, d.upper, joint)
      fo.add(cyl(0.12, 0.08, d.fore * 0.8, 12), hull, { p: [0, -d.fore * 0.55, 0] })
      fo.add(sphere(0.12), main, { p: [0, -d.fore, 0] })
      fo.add(torus(0.12, 0.02), glow, { p: [0, -d.fore * 0.7, 0], r: [PI / 2, 0, 0], glow: 1 })
    })
  } else if (id === 'juniper') {
    const skin = '#8a5a44', coat = main, leather = '#6a3f2e', hair = '#e9e2f4'
    P.torso.add(capsule(0.2, 0.24, 14), coat, { p: [0, 0.28, 0], shade: 0.25 })
    P.torso.add(cyl(0.2, 0.3, 0.3, 14), coat, { p: [-0.02, 0.06, 0], shade: 0.35 })
    P.torso.add(torus(0.215, 0.028, 6, 20), '#ffd45a', { p: [0, 0.14, 0], r: [PI / 2, 0, 0] })
    P.torso.add(box(0.05, 0.52, 0.06), leather, { p: [0.19, 0.3, 0], r: [0.7, 0, 0] })
    P.torso.add(box(0.2, 0.22, 0.16), leather, { p: [-0.08, 0.04, -0.28] })
    P.torso.add(cyl(0.07, 0.07, 0.46, 10), '#e8d8b0', { p: [-0.25, 0.32, 0], r: [0.9, 0, 0] })
    P.hips.add(sphere(0.18), '#2b2a4a', { s: [1, 0.8, 1.1] })
    P.head.add(sphere(0.28, 20, 16), skin, { p: [0, 0.29, 0] })
    P.head.add(sphere(0.31, 18, 12), hair, { p: [-0.07, 0.36, 0], s: [1, 0.9, 1.04] })
    for (let i = 0; i < 5; i++) P.head.add(sphere(0.11 - i * 0.012), hair, { p: [-0.3 - i * 0.05, 0.22 - i * 0.13, 0.06 * (i % 2)] })
    P.head.add(sphere(0.06), '#ff8a3d', { p: [-0.53, -0.38, 0], glow: 0.3 })
    // A flat-crowned surveyor's hat with a brass lens.
    P.head.add(cyl(0.44, 0.46, 0.04, 20), '#3a2f52', { p: [-0.03, 0.52, 0], r: [0, 0, 0.1] })
    P.head.add(cyl(0.2, 0.25, 0.17, 16), '#3a2f52', { p: [-0.05, 0.61, 0], r: [0, 0, 0.1] })
    P.head.add(torus(0.245, 0.028, 6, 22), coat, { p: [-0.045, 0.56, 0], r: [PI / 2, 0.1, 0] })
    P.head.add(torus(0.075, 0.022), '#ffd45a', { p: [0.19, 0.62, 0.12], r: [0, PI / 2, 0] })
    eyes(P.head, 0.3, 0.235, 0.11, 0.072, '#3fae7a')
    both((th, sh, up, fo, z) => {
      limb(th, 0.095, d.thigh, '#2b2a4a'); limb(sh, 0.08, d.shin - 0.06, leather)
      sh.add(capsule(0.095, 0.13), leather, { p: [0.05, -d.shin + 0.06, 0], r: [0, 0, PI / 2], shade: 0.3 })
      sh.add(torus(0.1, 0.03), '#ffd45a', { p: [0, -d.shin * 0.3, 0], r: [PI / 2, 0, 0] })
      limb(up, 0.085, d.upper, coat); limb(fo, 0.068, d.fore - 0.04, skin)
      fo.add(cyl(0.095, 0.075, 0.13, 10), leather, { p: [0, -d.fore + 0.11, 0] })
      fo.add(sphere(0.085), leather, { p: [0, -d.fore, 0] })
      if (z < 0) { fo.add(torus(0.13, 0.03, 6, 16), '#b9c2d4', { p: [0, -d.fore + 0.02, 0], glow: 0.2 }); fo.add(cone(0.05, 0.16, 6), '#b9c2d4', { p: [0.14, -d.fore - 0.1, 0], r: [0, 0, -2.4] }) }
    })
    // The compass-needle rapier.
    P.foreF.add(cone(0.055, 0.9, 6), '#e9f4ff', { p: [0.5, -d.fore - 0.02, 0], r: [0, 0, -PI / 2], s: [1, 1, 0.45], glow: 0.35, flat: true })
    P.foreF.add(cone(0.055, 0.2, 6), '#ff5a5f', { p: [-0.07, -d.fore - 0.02, 0], r: [0, 0, PI / 2], s: [1, 1, 0.5] })
    P.foreF.add(torus(0.09, 0.022), '#ffd45a', { p: [0.05, -d.fore - 0.02, 0], r: [0, PI / 2, 0] })
  } else if (id === 'bulwark') {
    const shell = main, deep = mix(main, '#10082a', 0.45), horn = '#f2d9a8', apron = '#7a4a32'
    P.torso.add(sphere(0.46, 22, 16), shell, { p: [-0.12, 0.44, 0], s: [1, 1.05, 1.18], shade: 0.35 })
    P.torso.add(box(0.03, 0.8, 0.03), '#ffd45a', { p: [-0.55, 0.48, 0], r: [0, 0, -0.25], glow: 0.4 })
    for (const s of [-1, 1]) for (const [y, x] of [[0.62, -0.46], [0.36, -0.5]]) P.torso.add(sphere(0.055), '#8ff4ff', { p: [x, y, s * 0.3], glow: 0.9 })
    P.torso.add(sphere(0.36, 16, 12), '#4a3566', { p: [0.1, 0.34, 0], s: [0.9, 1, 1.15] })
    P.torso.add(box(0.1, 0.56, 0.62), apron, { p: [0.4, 0.2, 0], r: [0, 0, 0.1], shade: 0.25 })
    P.torso.add(torus(0.36, 0.055, 6, 24), '#ffd45a', { p: [0.02, 0.05, 0], r: [PI / 2, 0, 0], s: [1.1, 1.2, 1] })
    P.hips.add(sphere(0.3), deep, { s: [1, 0.75, 1.3] })
    P.head.add(sphere(0.25, 18, 14), deep, { p: [0.18, 0.12, 0], s: [1, 0.9, 1.15] })
    // The great forked horn.
    P.head.add(cyl(0.07, 0.13, 0.46, 9), horn, { p: [0.42, 0.34, 0], r: [0, 0, -0.55] })
    for (const s of [-1, 1]) P.head.add(cone(0.06, 0.28, 8), horn, { p: [0.55, 0.62, s * 0.09], r: [s * 0.5, 0, -0.2] })
    for (const s of [-1, 1]) { P.head.add(sphere(0.065), '#ffcf4d', { p: [0.37, 0.16, s * 0.15], glow: 1 }); P.head.add(cyl(0.014, 0.014, 0.26, 5), deep, { p: [0.28, 0.36, s * 0.22], r: [s * 0.7, 0, -0.4] }); P.head.add(sphere(0.045), horn, { p: [0.33, 0.47, s * 0.31] }) }
    both((th, sh, up, fo, z) => {
      limb(th, 0.16, d.thigh, deep); limb(sh, 0.13, d.shin - 0.1, shell)
      sh.add(box(0.36, 0.14, 0.3), deep, { p: [0.07, -d.shin + 0.06, 0], shade: 0.3 })
      up.add(sphere(0.22), shell, {}); limb(up, 0.13, d.upper, deep)
      fo.add(cyl(0.2, 0.15, d.fore * 0.85, 12), shell, { p: [0, -d.fore * 0.55, 0] })
      fo.add(torus(0.19, 0.04, 6, 16), '#ffd45a', { p: [0, -d.fore * 0.85, 0], r: [PI / 2, 0, 0] })
      if (z > 0) { // the forge hammer fist
        fo.add(box(0.46, 0.34, 0.36), '#aab4c8', { p: [0.02, -d.fore - 0.14, 0] })
        for (const s of [-1, 1]) fo.add(box(0.07, 0.38, 0.4), '#ffd45a', { p: [s * 0.24, -d.fore - 0.14, 0] })
        fo.add(box(0.2, 0.12, 0.37), '#ff8a3d', { p: [0.02, -d.fore - 0.14, 0], glow: 0.9 })
      } else fo.add(sphere(0.17), deep, { p: [0, -d.fore - 0.04, 0] })
    })
  } else if (id === 'inkwell') {
    const skin = main, pale2 = mix(main, '#ffffff', 0.5), smock = '#f4efe2'
    P.torso.add(sphere(0.27, 18, 14), skin, { p: [0, 0.24, 0], s: [0.9, 1.05, 1] })
    P.torso.add(cyl(0.22, 0.34, 0.4, 16), smock, { p: [0, 0.14, 0], shade: 0.2 })
    for (const [x, y, z, c] of [[0.26, 0.2, 0.1, '#4fc3ff'], [0.29, 0.06, -0.08, '#ffd45a'], [0.22, 0.3, -0.14, '#63d471'], [0.3, 0.1, 0.17, '#8a5cff']]) P.torso.add(sphere(0.055), c, { p: [x, y, z], s: [0.35, 1, 1], glow: 0.35 })
    P.hips.add(sphere(0.2), skin, { s: [1, 0.8, 1.2] })
    P.head.add(sphere(0.37, 22, 16), skin, { p: [-0.02, 0.38, 0], s: [1.05, 1.08, 1.02] })
    P.head.add(sphere(0.28, 16, 12), skin, { p: [-0.22, 0.6, 0], s: [1, 0.9, 0.95] })
    for (const [x, y, z] of [[-0.2, 0.78, 0.16], [0.02, 0.72, -0.2], [-0.38, 0.62, 0.08]]) P.head.add(sphere(0.06), pale2, { p: [x, y, z] })
    eyes(P.head, 0.36, 0.29, 0.15, 0.11, '#2a1d5a')
    P.head.add(cyl(0.2, 0.25, 0.07, 16), '#3a2f7a', { p: [0.06, 0.77, 0.05], r: [0.25, 0, -0.2] })
    P.head.add(sphere(0.04), '#3a2f7a', { p: [0.08, 0.84, 0.06] })
    P.head.add(torus(0.055, 0.018), '#7a2350', { p: [0.36, 0.2, 0], r: [0, PI / 2, 0] })
    // Curling tentacles for limbs, with suckers.
    both((th, sh, up, fo) => {
      for (const [g, len, r] of [[th, d.thigh, 0.12], [sh, d.shin, 0.095], [up, d.upper, 0.095], [fo, d.fore, 0.075]]) {
        limb(g, r, len, skin)
        for (let i = 1; i < 3; i++) g.add(sphere(r * 0.35, 8, 6), pale2, { p: [r * 0.9, -len * i / 3, 0] })
      }
      sh.add(torus(0.12, 0.055, 8, 14), skin, { p: [0.09, -d.shin + 0.04, 0], r: [PI / 2, 0, 0] })
      fo.add(torus(0.08, 0.035, 8, 12), skin, { p: [0.04, -d.fore - 0.02, 0] })
    })
    // The loaded brush.
    P.foreF.add(cyl(0.045, 0.045, 0.85, 8), '#8a5a3c', { p: [0.3, -d.fore, 0], r: [0, 0, -PI / 2] })
    P.foreF.add(cyl(0.085, 0.06, 0.14, 10), '#c9d2e4', { p: [0.76, -d.fore, 0], r: [0, 0, -PI / 2] })
    P.foreF.add(cone(0.13, 0.36, 10), '#3a1f6a', { p: [0.99, -d.fore, 0], r: [0, 0, -PI / 2] })
    P.foreF.add(sphere(0.07), '#c46bff', { p: [1.16, -d.fore, 0], glow: 1 })
  } else if (id === 'rook') {
    const feather = '#dfe6f0', slate = '#3a4668', sash = main, stone = '#2a2f44'
    P.torso.add(capsule(0.23, 0.28, 14), slate, { p: [0, 0.31, 0], shade: 0.25 })
    P.torso.add(box(0.1, 0.34, 0.4), '#8591b3', { p: [0.17, 0.4, 0] })
    P.torso.add(box(0.04, 0.2, 0.2), sash, { p: [0.23, 0.42, 0], r: [PI / 4, 0, 0], glow: 0.25 })
    P.torso.add(torus(0.24, 0.07, 8, 20), sash, { p: [0, 0.1, 0], r: [PI / 2, 0, 0] })
    for (const s of [-1, 1]) { P.torso.add(sphere(0.17), '#8591b3', { p: [0, 0.55, s * 0.3], s: [1.1, 0.7, 1.1] }); for (let i = 0; i < 3; i++) P.torso.add(cone(0.06, 0.36, 5), feather, { p: [-0.2 - i * 0.06, 0.46 - i * 0.08, s * (0.24 - i * 0.04)], r: [0, 0, 1.9 + i * 0.2], flat: true }) }
    P.hips.add(cyl(0.22, 0.3, 0.3, 12), slate, { p: [0, -0.04, 0], shade: 0.3 })
    P.head.add(cyl(0.085, 0.11, 0.3, 10), feather, { p: [0.03, 0.12, 0], r: [0, 0, -0.2] })
    P.head.add(sphere(0.22, 18, 14), feather, { p: [0.1, 0.34, 0], s: [1.15, 0.95, 0.95] })
    P.head.add(cone(0.085, 0.52, 8), '#ffb03d', { p: [0.54, 0.3, 0], r: [0, 0, -PI / 2 - 0.12] })
    P.head.add(sphere(0.2, 14, 10), stone, { p: [0.07, 0.43, 0], s: [1.2, 0.62, 1.04] })
    for (let i = 0; i < 3; i++) P.head.add(cone(0.035, 0.44 - i * 0.06, 5), i === 1 ? sash : slate, { p: [-0.28 - i * 0.02, 0.46 - i * 0.07, (i - 1) * 0.05], r: [0, 0, 1.75 + i * 0.22] })
    for (const s of [-1, 1]) { P.head.add(sphere(0.05), '#fff2a0', { p: [0.26, 0.37, s * 0.19], glow: 0.8 }); P.head.add(sphere(0.025), '#16122f', { p: [0.29, 0.37, s * 0.225], glow: 0.6 }) }
    both((th, sh, up, fo, z) => {
      limb(th, 0.11, d.thigh, slate); limb(sh, 0.052, d.shin - 0.04, '#e8a13d')
      for (const a of [-0.5, 0, 0.5]) sh.add(cone(0.04, 0.24, 5), '#e8a13d', { p: [0.11 * Math.cos(a), -d.shin + 0.02, 0.11 * Math.sin(a)], r: [0, -a, -PI / 2] })
      limb(up, 0.09, d.upper, slate); limb(fo, 0.075, d.fore - 0.02, '#8591b3')
      fo.add(sphere(0.095), stone, { p: [0, -d.fore, 0] })
    })
    // Greatsword of river stone.
    P.foreF.add(cyl(0.04, 0.04, 0.42, 8), '#6a3f2e', { p: [0.02, -d.fore, 0], r: [0, 0, -PI / 2] })
    P.foreF.add(box(0.08, 0.44, 0.12), '#c9a25a', { p: [0.24, -d.fore, 0] })
    P.foreF.add(box(1.25, 0.25, 0.07), stone, { p: [0.9, -d.fore, 0], flat: true })
    P.foreF.add(cone(0.18, 0.3, 4), stone, { p: [1.66, -d.fore, 0], r: [0, 0, -PI / 2], s: [1, 1, 0.3], flat: true })
    P.foreF.add(box(1.2, 0.05, 0.085), '#ffb46a', { p: [0.9, -d.fore, 0], glow: 1 })
  } else if (id === 'nim') {
    const fur = '#f6efe4', wing = main, plum = '#4a3a78'
    P.torso.add(capsule(0.17, 0.18, 14), plum, { p: [0, 0.24, 0] })
    P.torso.add(sphere(0.2, 14, 10), fur, { p: [0, 0.42, 0], s: [1.05, 0.7, 1.25] })
    for (const s of [-1, 1]) {
      // Four dusty wings, with eye spots.
      P.torso.add(sphere(0.42, 18, 10), wing, { p: [-0.34, 0.6, s * 0.34], s: [0.9, 1.05, 0.08], r: [s * 0.55, s * 0.4, 0.6], glow: 0.25 })
      P.torso.add(sphere(0.3, 16, 8), mix(wing, '#ff9ec4', 0.5), { p: [-0.32, 0.08, s * 0.28], s: [0.85, 1, 0.08], r: [s * 0.3, s * 0.4, -0.55], glow: 0.25 })
      P.torso.add(sphere(0.12), '#ffd45a', { p: [-0.42, 0.72, s * 0.39], s: [1, 1, 0.25], r: [s * 0.55, s * 0.4, 0.6], glow: 0.8 })
    }
    P.hips.add(sphere(0.2, 14, 10), fur, { p: [-0.06, -0.04, 0], s: [1.1, 0.9, 1] })
    for (let i = 0; i < 3; i++) P.hips.add(sphere(0.15 - i * 0.035), i % 2 ? plum : fur, { p: [-0.22 - i * 0.12, -0.1 - i * 0.07, 0] })
    P.head.add(sphere(0.3, 20, 16), fur, { p: [0, 0.27, 0], s: [1, 0.95, 1.08] })
    eyes(P.head, 0.28, 0.22, 0.14, 0.11, '#5a2a9a', '#2a1d4a')
    for (const s of [-1, 1]) {
      P.head.add(cyl(0.012, 0.016, 0.42, 5), plum, { p: [0.06, 0.68, s * 0.14], r: [s * 0.35, 0, -0.2] })
      for (let i = 0; i < 4; i++) P.head.add(sphere(0.07 - i * 0.008, 8, 6), wing, { p: [0.13 + i * 0.015, 0.78 + i * 0.075, s * (0.2 + i * 0.028)], s: [1.5, 0.5, 0.8], glow: 0.4 })
    }
    both((th, sh, up, fo) => {
      limb(th, 0.068, d.thigh, plum); limb(sh, 0.052, d.shin - 0.04, plum)
      sh.add(sphere(0.085), fur, { p: [0.03, -d.shin + 0.03, 0], s: [1.4, 0.8, 1] })
      limb(up, 0.058, d.upper, plum); limb(fo, 0.048, d.fore - 0.02, plum)
      fo.add(torus(0.075, 0.03, 6, 12), fur, { p: [0, -d.fore + 0.1, 0], r: [PI / 2, 0, 0] })
      fo.add(sphere(0.07), fur, { p: [0, -d.fore, 0] })
      fo.add(sphere(0.035), '#ffe58a', { p: [0.06, -d.fore - 0.04, 0.03], glow: 1 })
    })
  } else if (id === 'kestra') {
    // A lean glassblower: furnace goggles, a short cape of a collar, two glass blades.
    const skin = '#c98a6a', hair = '#e8603a', cloth = '#25324f'
    P.torso.add(capsule(0.19, 0.24, 14), cloth, { p: [0, 0.28, 0], shade: 0.25 })
    P.torso.add(box(0.1, 0.36, 0.34), main, { p: [0.13, 0.3, 0] })
    P.torso.add(torus(0.2, 0.06, 8, 18), main, { p: [0, 0.52, 0], r: [PI / 2, 0, 0] })
    for (let i = 0; i < 3; i++) P.torso.add(new THREE.OctahedronGeometry(0.06), '#c8fbff', { p: [0.19, 0.18 + i * 0.12, 0.1], glow: 0.8, flat: true })
    P.hips.add(sphere(0.17), cloth, { s: [1, 0.8, 1.1] }); P.hips.add(torus(0.18, 0.035), '#ffd45a', { p: [0, 0.08, 0], r: [PI / 2, 0, 0] })
    P.head.add(sphere(0.29, 20, 16), skin, { p: [0, 0.3, 0] })
    P.head.add(sphere(0.31, 18, 12), hair, { p: [-0.08, 0.38, 0], s: [1, 0.92, 1.03] })
    for (let i = 0; i < 4; i++) P.head.add(cone(0.11 - i * 0.015, 0.3, 7), hair, { p: [-0.16 - i * 0.12, 0.66 - i * 0.1, 0], r: [0, 0, 0.7 + i * 0.3], flat: true })
    for (const s of [-1, 1]) { P.head.add(torus(0.09, 0.03), '#6a3f2e', { p: [0.25, 0.48, s * 0.11], r: [0, PI / 2, 0] }); P.head.add(sphere(0.075), '#ffb45a', { p: [0.24, 0.48, s * 0.11], s: [0.45, 1, 1], glow: 0.9 }) }
    eyes(P.head, 0.3, 0.245, 0.11, 0.072, '#2fa8c0')
    both((th, sh, up, fo) => {
      limb(th, 0.09, d.thigh, cloth); limb(sh, 0.075, d.shin - 0.06, main)
      sh.add(capsule(0.09, 0.12), '#3a2430', { p: [0.04, -d.shin + 0.06, 0], r: [0, 0, PI / 2] })
      limb(up, 0.08, d.upper, main); limb(fo, 0.065, d.fore - 0.04, skin)
      fo.add(sphere(0.085), '#3a2430', { p: [0, -d.fore, 0] })
      fo.add(cone(0.06, 0.78, 4), '#c8fbff', { p: [0.44, -d.fore, 0], r: [0, 0, -PI / 2], s: [1, 1, 0.35], glow: 0.6, flat: true })
      fo.add(torus(0.08, 0.025), '#ffd45a', { p: [0.07, -d.fore, 0], r: [0, PI / 2, 0] })
    })
  } else if (id === 'hobb') {
    // A walrus off the docks: knitted cap, striped jersey, great flat flippers for hands.
    const hide = alt ? '#8a93a8' : '#a9735a', jersey = main, cream = '#f4ead8'
    P.torso.add(sphere(0.46, 20, 16), jersey, { p: [0, 0.36, 0], s: [1, 1.05, 1.15], shade: 0.3 })
    for (let i = 0; i < 3; i++) P.torso.add(torus(0.44 - Math.abs(i - 1) * 0.05, 0.035, 6, 26), cream, { p: [0, 0.2 + i * 0.17, 0], r: [PI / 2, 0, 0], s: [1.02, 1.17, 1] })
    P.hips.add(sphere(0.3), '#3a3f5a', { s: [1, 0.75, 1.25] }); P.hips.add(torus(0.3, 0.05), '#6a3f2e', { p: [0, 0.14, 0], r: [PI / 2, 0, 0], s: [1, 1.2, 1] })
    P.head.add(sphere(0.29, 18, 14), hide, { p: [0.04, 0.24, 0], s: [1, 0.95, 1.1] })
    for (const s of [-1, 1]) {
      P.head.add(sphere(0.17, 14, 10), '#d9a98a', { p: [0.27, 0.14, s * 0.13], s: [0.9, 0.8, 1] })
      P.head.add(cone(0.055, 0.36, 8), '#fff6e0', { p: [0.34, -0.08, s * 0.11], r: [PI, 0, 0.14] })
      for (let i = 0; i < 3; i++) P.head.add(cyl(0.006, 0.006, 0.22, 4), cream, { p: [0.34, 0.14 - i * 0.04, s * 0.27], r: [s * (1.3 - i * 0.2), 0, 0] })
    }
    P.head.add(sphere(0.06), '#3a1d20', { p: [0.4, 0.24, 0] })
    eyes(P.head, 0.36, 0.25, 0.11, 0.055)
    P.head.add(sphere(0.3, 18, 10), '#c4463f', { p: [0, 0.42, 0], s: [1, 0.62, 1.08] }); P.head.add(torus(0.27, 0.06, 8, 22), '#e8604f', { p: [0, 0.42, 0], r: [PI / 2, 0, 0], s: [1.03, 1.1, 1] }); P.head.add(sphere(0.09), cream, { p: [-0.06, 0.64, 0] })
    both((th, sh, up, fo) => {
      limb(th, 0.17, d.thigh, '#3a3f5a'); limb(sh, 0.14, d.shin - 0.1, '#3a3f5a')
      sh.add(box(0.4, 0.14, 0.3), '#2a2430', { p: [0.09, -d.shin + 0.06, 0] })
      up.add(sphere(0.2), jersey, {}); limb(up, 0.13, d.upper, jersey); limb(fo, 0.12, d.fore - 0.04, hide)
      fo.add(sphere(0.2, 14, 10), hide, { p: [0.03, -d.fore - 0.08, 0], s: [1, 1.15, 0.6], shade: -0.2 })
    })
  } else if (id === 'orla') {
    // A beekeeper: wide veiled hat, quilted smock, smoker can on her back.
    const skin = '#e8b48c', smock = '#f6efd8', dark2 = '#4a3a2a'
    P.torso.add(capsule(0.23, 0.22, 14), smock, { p: [0, 0.28, 0], shade: 0.2 })
    P.torso.add(cyl(0.22, 0.33, 0.32, 16), main, { p: [0, 0.05, 0], shade: 0.3 })
    P.torso.add(torus(0.23, 0.035, 6, 20), dark2, { p: [0, 0.18, 0], r: [PI / 2, 0, 0] })
    P.torso.add(cyl(0.14, 0.14, 0.34, 12), '#9aa4b8', { p: [-0.3, 0.3, 0] }); P.torso.add(cone(0.14, 0.18, 12), '#9aa4b8', { p: [-0.3, 0.56, 0] }); P.torso.add(sphere(0.09), '#e8e8f0', { p: [-0.34, 0.72, 0] })
    P.hips.add(sphere(0.19), dark2, { s: [1, 0.8, 1.15] })
    P.head.add(sphere(0.27, 20, 16), skin, { p: [0, 0.28, 0] })
    P.head.add(sphere(0.29, 16, 12), '#3a2430', { p: [-0.09, 0.32, 0] })
    eyes(P.head, 0.29, 0.225, 0.105, 0.07, '#4a7a3a')
    P.head.add(cyl(0.52, 0.54, 0.035, 24), '#e8c46a', { p: [0, 0.52, 0] }); P.head.add(cyl(0.22, 0.28, 0.2, 18), '#e8c46a', { p: [0, 0.63, 0] }); P.head.add(torus(0.27, 0.03, 6, 22), main, { p: [0, 0.56, 0], r: [PI / 2, 0, 0] })
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; if (Math.cos(a) > 0.6) continue; P.head.add(cyl(0.007, 0.007, 0.42, 4), '#d8d0b8', { p: [Math.cos(a) * 0.46, 0.3, Math.sin(a) * 0.46] }) }
    both((th, sh, up, fo) => {
      limb(th, 0.095, d.thigh, dark2); limb(sh, 0.085, d.shin - 0.08, dark2)
      sh.add(capsule(0.11, 0.12), main, { p: [0.05, -d.shin + 0.07, 0], r: [0, 0, PI / 2], shade: 0.3 })
      limb(up, 0.095, d.upper, smock); limb(fo, 0.08, d.fore - 0.04, smock)
      fo.add(cyl(0.11, 0.09, 0.16, 10), main, { p: [0, -d.fore + 0.08, 0] }); fo.add(sphere(0.1), main, { p: [0, -d.fore - 0.02, 0] })
    })
  } else if (id === 'tock') {
    // A tin bandsman: tall plumed shako, a key in the back, a drum at the hip and two sticks.
    const tin = '#dfe4ee', brass = '#d9a63a', navy = '#27305a'
    P.torso.add(cyl(0.27, 0.23, 0.56, 16), main, { p: [0, 0.29, 0], shade: 0.25 })
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { P.torso.add(sphere(0.035), brass, { p: [0.25, 0.14 + i * 0.14, s * 0.09], glow: 0.3 }); P.torso.add(box(0.02, 0.02, 0.14), brass, { p: [0.26, 0.14 + i * 0.14, 0] }) }
    for (const s of [-1, 1]) P.torso.add(sphere(0.13), brass, { p: [0, 0.54, s * 0.34], s: [1.2, 0.5, 1] })
    P.torso.add(cyl(0.035, 0.035, 0.26, 8), brass, { p: [-0.36, 0.34, 0], r: [0, 0, PI / 2] }); for (const s of [-1, 1]) P.torso.add(torus(0.11, 0.035, 8, 16), brass, { p: [-0.5, 0.34 + s * 0.11, 0] })
    P.hips.add(sphere(0.2), navy, { s: [1, 0.8, 1.15] }); P.hips.add(cyl(0.24, 0.24, 0.24, 18), '#f4ead8', { p: [0.3, -0.02, 0], r: [0, 0, 1.2] }); P.hips.add(torus(0.245, 0.03, 6, 20), main, { p: [0.4, 0.02, 0], r: [0, PI / 2, 1.2] })
    P.head.add(sphere(0.25, 18, 14), tin, { p: [0, 0.27, 0] })
    for (const s of [-1, 1]) { P.head.add(sphere(0.06), navy, { p: [0.22, 0.3, s * 0.1], s: [0.5, 1.2, 1] }); P.head.add(sphere(0.022), '#9ff0ff', { p: [0.255, 0.32, s * 0.1], glow: 1 }); P.head.add(sphere(0.055), '#ff8a8a', { p: [0.19, 0.19, s * 0.17], s: [0.4, 0.8, 1] }) }
    P.head.add(box(0.03, 0.02, 0.18), navy, { p: [0.25, 0.14, 0] })
    P.head.add(cyl(0.24, 0.22, 0.42, 18), navy, { p: [0, 0.66, 0] }); P.head.add(torus(0.235, 0.03, 6, 22), brass, { p: [0, 0.48, 0], r: [PI / 2, 0, 0] }); P.head.add(sphere(0.07), brass, { p: [0.23, 0.68, 0], s: [0.3, 1, 1], glow: 0.4 }); P.head.add(sphere(0.11), main, { p: [0, 1, 0], s: [1, 1.5, 1], glow: 0.3 })
    both((th, sh, up, fo) => {
      limb(th, 0.095, d.thigh, navy); limb(sh, 0.085, d.shin - 0.1, navy)
      sh.add(box(0.3, 0.12, 0.2), '#1d1b33', { p: [0.06, -d.shin + 0.05, 0] }); th.add(sphere(0.07), brass, { p: [0, -d.thigh, 0] })
      limb(up, 0.085, d.upper, main); limb(fo, 0.07, d.fore - 0.04, main); up.add(sphere(0.07), brass, { p: [0, -d.upper, 0] })
      fo.add(sphere(0.09), tin, { p: [0, -d.fore, 0] })
      fo.add(cyl(0.025, 0.025, 0.56, 6), '#a5663f', { p: [0.28, -d.fore, 0], r: [0, 0, -PI / 2] }); fo.add(sphere(0.065), '#f4ead8', { p: [0.58, -d.fore, 0] })
    })
  } else if (id === 'fennel') {
    // A mountain goat in climbing gear: curled horns, beard, rope coil and a red scarf.
    const fur = alt ? '#c9bfb0' : '#efe8da', horn = '#8a6a4a', coat = main, gear = '#5a4030'
    P.torso.add(capsule(0.23, 0.24, 14), coat, { p: [0, 0.29, 0], shade: 0.3 })
    P.torso.add(torus(0.23, 0.06, 8, 20), '#d8483f', { p: [0, 0.52, 0], r: [PI / 2, 0, 0] })
    for (let i = 0; i < 3; i++) P.torso.add(torus(0.19 - i * 0.012, 0.03, 6, 20), '#e8c46a', { p: [-0.25 - i * 0.02, 0.3, 0], r: [0, PI / 2, i * 0.15] })
    P.torso.add(box(0.05, 0.5, 0.07), gear, { p: [0.21, 0.3, 0], r: [-0.7, 0, 0] })
    P.hips.add(sphere(0.21), gear, { s: [1, 0.8, 1.15] }); P.hips.add(cone(0.08, 0.22, 7), fur, { p: [-0.24, 0.04, 0], r: [0, 0, 1.1] })
    P.head.add(sphere(0.25, 18, 14), fur, { p: [0, 0.29, 0] })
    P.head.add(capsule(0.13, 0.16, 12), fur, { p: [0.22, 0.22, 0], r: [0, 0, -PI / 2 - 0.2] })
    P.head.add(sphere(0.06), '#d98a8a', { p: [0.39, 0.22, 0], s: [0.7, 0.8, 1.2] })
    P.head.add(cone(0.08, 0.3, 7), fur, { p: [0.24, -0.04, 0], r: [PI, 0, -0.2], flat: true })
    eyes(P.head, 0.36, 0.2, 0.12, 0.07, '#4a3410', '#ffe9a0')
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) { const a = 0.5 + i * 0.55; P.head.add(sphere(0.09 - i * 0.01, 8, 6), horn, { p: [-0.02 - Math.sin(a) * 0.24, 0.46 + Math.cos(a) * 0.2, s * (0.14 + i * 0.028)], flat: true }) }
      P.head.add(cone(0.07, 0.26, 7), fur, { p: [-0.06, 0.34, s * 0.3], r: [s * 1.9, 0, 0] })
    }
    both((th, sh, up, fo, z) => {
      limb(th, 0.12, d.thigh, gear); limb(sh, 0.075, d.shin - 0.06, fur)
      sh.add(cyl(0.08, 0.11, 0.13, 8), '#3a2a20', { p: [0.02, -d.shin + 0.05, 0], flat: true })
      limb(up, 0.095, d.upper, coat); limb(fo, 0.075, d.fore - 0.04, fur)
      fo.add(sphere(0.095), gear, { p: [0, -d.fore, 0] })
      if (z > 0) { fo.add(cyl(0.028, 0.028, 0.62, 6), '#a5663f', { p: [0.22, -d.fore, 0], r: [0, 0, -PI / 2] }); fo.add(cone(0.05, 0.34, 6), '#c9d2e4', { p: [0.52, -d.fore + 0.11, 0], r: [0, 0, 0.35] }); fo.add(cone(0.05, 0.2, 6), '#c9d2e4', { p: [0.52, -d.fore - 0.09, 0], r: [PI, 0, 0] }) }
    })
  } else if (id === 'bracken') {
    // A broad badger in a forester's hood, with a longbow and a quiver.
    const fur = '#4a4652', cream = '#f2ead8', leather = '#7a5236'
    P.torso.add(capsule(0.32, 0.22, 16), main, { p: [0, 0.33, 0], s: [0.95, 1, 1.15], shade: 0.3 })
    P.torso.add(torus(0.31, 0.04, 6, 22), leather, { p: [0, 0.14, 0], r: [PI / 2, 0, 0], s: [1, 1.15, 1] }); P.torso.add(box(0.06, 0.66, 0.08), leather, { p: [0.29, 0.34, 0], r: [0.75, 0, 0] })
    P.torso.add(cyl(0.12, 0.09, 0.6, 10), leather, { p: [-0.36, 0.4, 0.06], r: [0.3, 0, 0.35] })
    for (let i = 0; i < 3; i++) P.torso.add(cone(0.05, 0.2, 5), '#ff7a59', { p: [-0.48 - i * 0.03, 0.78, -0.08 + i * 0.09], r: [0.3, 0, 0.35] })
    P.hips.add(sphere(0.26), leather, { s: [1, 0.75, 1.2] })
    P.head.add(sphere(0.28, 18, 14), cream, { p: [0.02, 0.27, 0], s: [1, 0.95, 1.05] })
    P.head.add(capsule(0.12, 0.14, 12), cream, { p: [0.24, 0.2, 0], r: [0, 0, -PI / 2 - 0.15] }); P.head.add(sphere(0.07), '#1d1b33', { p: [0.4, 0.22, 0] })
    for (const s of [-1, 1]) { P.head.add(capsule(0.075, 0.34, 10), fur, { p: [0.1, 0.33, s * 0.17], r: [0, 0, -PI / 2 + 0.25] }); P.head.add(sphere(0.09), fur, { p: [-0.06, 0.55, s * 0.22], s: [0.6, 1, 1] }) }
    eyes(P.head, 0.34, 0.24, 0.16, 0.055, '#2a1a10', '#ffffff')
    P.head.add(sphere(0.31, 16, 10), main, { p: [-0.12, 0.34, 0], s: [0.9, 1.02, 1.08], shade: 0.3 }); P.head.add(cone(0.16, 0.3, 8), main, { p: [-0.3, 0.6, 0], r: [0, 0, 0.9], flat: true })
    both((th, sh, up, fo, z) => {
      limb(th, 0.14, d.thigh, '#3a3848'); limb(sh, 0.11, d.shin - 0.08, leather); sh.add(box(0.34, 0.14, 0.24), '#2a2430', { p: [0.07, -d.shin + 0.06, 0] })
      limb(up, 0.12, d.upper, main); limb(fo, 0.1, d.fore - 0.04, fur); fo.add(sphere(0.11), leather, { p: [0, -d.fore, 0] })
      if (z > 0) { for (const k of [-1, 1]) { fo.add(cyl(0.028, 0.04, 0.62, 6), '#a5663f', { p: [0.1, -d.fore + k * 0.28, 0], r: [0, 0, k * 0.38] }) } fo.add(cyl(0.008, 0.008, 1.12, 4), '#f4ead8', { p: [-0.03, -d.fore, 0] }); fo.add(sphere(0.07), main, { p: [0.22, -d.fore, 0] }) }
    })
  } else if (id === 'linnet') {
    // A hare in a racing scarf and goggles, holding a little crossbow.
    const fur = alt ? '#d8d0e0' : '#e8c9a0', cream = '#fff3df', strap = '#4a3040'
    P.torso.add(capsule(0.18, 0.2, 14), main, { p: [0, 0.25, 0], shade: 0.25 }); P.torso.add(sphere(0.13), cream, { p: [0.1, 0.36, 0], s: [0.8, 1, 1] })
    P.torso.add(torus(0.19, 0.055, 8, 18), '#ffd45a', { p: [0, 0.45, 0], r: [PI / 2, 0, 0] }); P.torso.add(box(0.05, 0.44, 0.05), strap, { p: [0.17, 0.24, 0], r: [-0.7, 0, 0] })
    P.hips.add(sphere(0.19), strap, { s: [1, 0.8, 1.15] }); P.hips.add(sphere(0.09), cream, { p: [-0.22, 0.04, 0] })
    P.head.add(sphere(0.27, 20, 16), fur, { p: [0, 0.28, 0] }); P.head.add(sphere(0.14, 14, 10), cream, { p: [0.2, 0.18, 0], s: [0.9, 0.75, 1.15] }); P.head.add(sphere(0.04), '#d9607a', { p: [0.33, 0.23, 0] })
    eyes(P.head, 0.35, 0.22, 0.12, 0.08, '#6a2a3a')
    for (const s of [-1, 1]) { P.head.add(capsule(0.08, 0.46, 10), fur, { p: [-0.12, 0.8, s * 0.13], r: [s * 0.18, 0, 0.3] }); P.head.add(capsule(0.035, 0.36, 8), '#ff9ab0', { p: [-0.07, 0.8, s * 0.135], r: [s * 0.18, 0, 0.3] }) }
    P.head.add(torus(0.26, 0.03, 6, 22), strap, { p: [0, 0.45, 0], r: [PI / 2, 0.15, 0] }); for (const s of [-1, 1]) P.head.add(sphere(0.07), '#9ff0ff', { p: [0.23, 0.49, s * 0.1], s: [0.5, 1, 1], glow: 0.7 })
    both((th, sh, up, fo, z) => {
      limb(th, 0.095, d.thigh, strap); limb(sh, 0.065, d.shin - 0.06, fur); sh.add(capsule(0.085, 0.2), cream, { p: [0.09, -d.shin + 0.05, 0], r: [0, 0, PI / 2] })
      limb(up, 0.07, d.upper, main); limb(fo, 0.06, d.fore - 0.04, fur); fo.add(sphere(0.075), cream, { p: [0, -d.fore, 0] })
      if (z > 0) { fo.add(box(0.6, 0.09, 0.09), '#a5663f', { p: [0.24, -d.fore, 0] }); for (const k of [-1, 1]) fo.add(cyl(0.025, 0.035, 0.36, 6), main, { p: [0.42, -d.fore + k * 0.15, 0], r: [0, 0, k * 0.5] }); fo.add(cyl(0.006, 0.006, 0.6, 4), cream, { p: [0.33, -d.fore, 0] }) }
    })
  } else if (id === 'vesper') {
    // An owl in a star-map cloak with a crooked telescope staff.
    const feather = '#c9a98a', cream = '#f6ead2', night = '#241f52'
    P.torso.add(cyl(0.2, 0.44, 0.72, 18), night, { p: [0, 0.18, 0], shade: 0.35 }); P.torso.add(torus(0.42, 0.035, 8, 28), main, { p: [0, -0.16, 0], r: [PI / 2, 0, 0] })
    for (const [x, y, z] of [[0.34, 0.02, 0.14], [0.3, 0.2, -0.16], [0.25, 0.34, 0.1], [0.36, -0.06, -0.08], [-0.3, 0.14, 0.2]]) P.torso.add(new THREE.OctahedronGeometry(0.05), '#ffe58a', { p: [x, y, z], glow: 1 })
    P.torso.add(torus(0.2, 0.07, 8, 20), main, { p: [0, 0.52, 0], r: [PI / 2, 0, 0] })
    P.hips.add(cone(0.3, 0.34, 14), night, { p: [0, -0.1, 0], r: [PI, 0, 0] })
    P.head.add(sphere(0.32, 20, 16), feather, { p: [0, 0.3, 0], s: [1, 0.95, 1.1] })
    for (const s of [-1, 1]) { P.head.add(sphere(0.18, 16, 12), cream, { p: [0.2, 0.32, s * 0.14], s: [0.55, 1, 1] }); P.head.add(cone(0.09, 0.3, 7), feather, { p: [-0.02, 0.66, s * 0.25], r: [s * 0.6, 0, 0.2], flat: true }) }
    eyes(P.head, 0.32, 0.27, 0.14, 0.1, '#c8801a', '#fff0a0'); P.head.add(cone(0.06, 0.18, 6), '#ffb03d', { p: [0.36, 0.2, 0], r: [0, 0, -2.3] })
    both((th, sh, up, fo, z) => {
      limb(th, 0.08, d.thigh, night); limb(sh, 0.045, d.shin - 0.04, '#e8a13d'); for (const a of [-0.5, 0, 0.5]) sh.add(cone(0.035, 0.2, 5), '#e8a13d', { p: [0.09 * Math.cos(a), -d.shin + 0.02, 0.09 * Math.sin(a)], r: [0, -a, -PI / 2] })
      limb(up, 0.11, d.upper, main); fo.add(cyl(0.07, 0.14, d.fore, 12), main, { p: [0, -d.fore / 2, 0] }); fo.add(sphere(0.08), feather, { p: [0, -d.fore, 0] })
      if (z > 0) { fo.add(cyl(0.03, 0.03, 1.2, 8), '#8a5a3c', { p: [0.3, -d.fore, 0], r: [0, 0, -PI / 2] }); fo.add(cyl(0.1, 0.07, 0.24, 12), '#c9a25a', { p: [0.94, -d.fore, 0], r: [0, 0, -PI / 2] }); fo.add(sphere(0.1), '#d9d0ff', { p: [1.12, -d.fore, 0], glow: 1 }) }
    })
  }
  return { P, main, pale }
}

// ---- poses. Angles swing forward (+x) when positive. l = lean, h = head, a/e = arm and elbow, t/k = thigh and knee (F near, B far).
const BASE = { l: 0.05, h: 0, aF: 0.35, eF: 0.7, aB: -0.25, eB: 0.8, tF: 0.22, kF: -0.3, tB: -0.2, kB: -0.25, y: 0, roll: 0, twist: 0 }
const pose = o => ({ ...BASE, ...o })
const ATTACKS = {
  jabA: [pose({ aF: -0.4, eF: 2.2, l: 0 }), pose({ aF: 1.6, eF: 0, l: 0.2, aB: -0.6, eB: 1.8 })],
  slash: [pose({ aF: 2.7, eF: 0.9, l: -0.3, aB: -0.8, tF: 0.4, tB: -0.4 }), pose({ aF: 0.7, eF: 0, l: 0.45, aB: -1.3, tF: 0.9, kF: -0.7, tB: -0.8, y: -0.14, twist: -0.5 })],
  slashUp: [pose({ aF: -0.3, eF: 0.6, l: 0.4, y: -0.2, tF: 0.8, kF: -1.3 }), pose({ aF: 3.5, eF: 0, l: -0.3, aB: -0.8, h: 0.3, y: 0.08 })],
  draw: [pose({ aF: 1.55, eF: 0.05, aB: 1.3, eB: 0.3, l: -0.05, tF: 0.5, tB: -0.4 }), pose({ aF: 1.57, eF: 0, aB: -0.5, eB: 2.3, l: -0.12, tF: 0.55, tB: -0.45 })],
  spell: [pose({ aF: -0.5, eF: 1.6, aB: -0.5, eB: 1.6, l: 0.25, y: -0.12 }), pose({ aF: 2.3, eF: 0.1, aB: 2.0, eB: 0.2, l: -0.18, h: 0.2, y: 0.06 })],
  jabB: [pose({ aB: -0.6, eB: 2.1 }), pose({ aB: 1.7, eB: 0, l: 0.28, aF: -0.2, eF: 1.8, twist: -0.4 })],
  kick: [pose({ tF: -0.6, kF: -1.6, l: -0.1, y: -0.06 }), pose({ tF: 1.55, kF: -0.05, l: -0.35, aF: -0.8, aB: 1, tB: -0.1 })],
  punch: [pose({ aF: -1.3, eF: 1.9, l: -0.2, aB: 1.1, tF: 0.4, tB: -0.4, y: -0.1 }), pose({ aF: 1.62, eF: 0, l: 0.45, aB: -1.1, tF: 0.8, kF: -0.6, tB: -0.6, y: -0.14, twist: -0.3 })],
  upper: [pose({ aF: -0.6, eF: 1.2, l: 0.4, y: -0.22, tF: 0.8, kF: -1.3, tB: 0, kB: -1.1 }), pose({ aF: 3.0, eF: 0.15, l: -0.2, aB: -0.5, y: 0.1, h: 0.25, tF: 0.1, kF: -0.1 })],
  sweep: [pose({ tF: -0.4, kF: -1.5, tB: 0.3, kB: -1.8, y: -0.3, l: 0.5 }), pose({ tF: 1.5, kF: -0.1, tB: 0.4, kB: -2.1, y: -0.44, l: 0.2, aF: -0.5, aB: 1.4 })],
  slide: [pose({ l: 0.4, y: -0.15, aF: -1, aB: -1.2 }), pose({ tF: 1.5, kF: -0.1, tB: 0.6, kB: -1.9, y: -0.4, l: -0.5, aF: -1.2, aB: -0.8 })],
  spin: [pose({ tF: 0.9, kF: -1.6, tB: 0.6, kB: -1.5, aF: 1, aB: -1 }), pose({ tF: 1.3, kF: -0.2, tB: -1.1, kB: -0.3, aF: 1.8, eF: 0.1, aB: -1.8, eB: 0.1 })],
  airkick: [pose({ tF: 0.3, kF: -1.9, l: 0, aF: 1.4 }), pose({ tF: 1.65, kF: 0, tB: -0.7, kB: -1.2, l: -0.45, aF: -0.9, aB: 1.2 })],
  backkick: [pose({ tB: 0.9, kB: -1.8, l: 0 }), pose({ tB: -1.6, kB: -0.05, l: 0.6, tF: 0.7, kF: -1.4, aF: 1.4, aB: 1, h: -0.3 })],
  flip: [pose({ tF: 0.9, kF: -1.6, l: 0.2 }), pose({ tF: 2.7, kF: -0.1, tB: 0.3, kB: -1.2, l: -0.9, aF: -1.2, aB: -0.9 })],
  stomp: [pose({ tF: 1.3, kF: -2, tB: 1.1, kB: -2, aF: 2.4, aB: 2.2 }), pose({ tF: 0.1, kF: 0, tB: -0.15, kB: -0.1, aF: 2.9, aB: -2.6, l: 0, y: -0.1 })],
  mallet: [pose({ aF: 3.6, eF: 0.4, aB: 3.3, eB: 0.5, l: -0.35, y: 0.05 }), pose({ aF: 0.9, eF: 0, aB: 0.8, eB: 0.1, l: 0.55, y: -0.25, tF: 0.8, kF: -1 })],
  throw: [pose({ aF: -2.2, eF: 1.1, l: -0.25, aB: 1.2 }), pose({ aF: 1.9, eF: 0.1, l: 0.4, aB: -1, tF: 0.6, tB: -0.5 })],
  cast: [pose({ aF: -0.3, eF: 1.8, aB: -0.1, eB: 1.9, l: -0.15 }), pose({ aF: 1.55, eF: 0.05, aB: 1.35, eB: 0.2, l: 0.15, tF: 0.5, tB: -0.4 })],
  dashstrike: [pose({ l: -0.2, aF: -1.2, eF: 1.8, y: -0.15, tF: 0.9, kF: -1.4 }), pose({ l: 0.85, aF: 1.6, eF: 0, aB: -1.6, eB: 0.2, tF: -0.3, tB: -1.1, kB: -0.5 })],
  shoulder: [pose({ l: -0.3, y: -0.2, tF: 0.8, kF: -1.3 }), pose({ l: 0.9, aF: 0.2, eF: 1.7, aB: -1.3, twist: -0.8, tF: 0.9, kF: -0.8, tB: -0.8, y: -0.1 })],
  rise: [pose({ y: -0.3, tF: 1, kF: -1.8, tB: 0.6, kB: -1.7, l: 0.3, aF: -0.8, aB: -0.8 }), pose({ aF: 3.1, eF: 0, aB: -0.3, tF: 0.6, kF: -1.3, tB: -0.2, l: -0.05, h: 0.3 })],
  spring: [pose({ y: -0.34, tF: 1.3, kF: -2.3, tB: 1, kB: -2.2, aF: 0.2, aB: 0 }), pose({ aF: 2.9, aB: -2.9, eF: 0.1, eB: 0.1, tF: 0.05, kF: -0.05, tB: -0.05, kB: -0.05, h: 0.2 })],
  whirl: [pose({ aF: 1.5, aB: -1.5, eF: 0.2, eB: 0.2 }), pose({ aF: 1.6, eF: 0, aB: -1.6, eB: 0, tF: 0.4, tB: -0.4 })],
  slam: [pose({ aF: 3.0, aB: 2.9, eF: 0.2, eB: 0.2, l: -0.3, tF: 0.9, kF: -1.6, tB: 0.6, kB: -1.5 }), pose({ aF: 0.5, aB: 0.3, eF: 0.1, eB: 0.1, l: 0.7, y: -0.32, tF: 1, kF: -1.6, tB: -0.3, kB: -1.2 })],
  guard: [pose({ aF: 1.2, eF: 1.8, aB: 0.8, eB: 1.9, l: -0.1, y: -0.1 }), pose({ aF: 1.3, eF: 1.7, aB: 0.9, eB: 1.8, l: -0.15, y: -0.14, tF: 0.6, kF: -0.8 })],
}

/** What this fighter should look like right now. */
export function targetPose(f, time) {
  const s = f.state, t = f.t
  if (s === 'run') {
    const p = time * 13 * (f.def.speed / 9) + f.i, a = Math.sin(p), c = Math.cos(p)
    return pose({ l: 0.32, aF: -a * 1.1, eF: 1.3, aB: a * 1.1, eB: 1.3, tF: a * 0.95 + 0.1, kF: -0.3 - Math.max(0, c) * 1.3, tB: -a * 0.95 + 0.1, kB: -0.3 - Math.max(0, -c) * 1.3, y: Math.abs(c) * 0.1 - 0.06 })
  }
  if (s === 'air') {
    if (f.vy > 3) return pose({ l: 0.08, aF: 2.3, eF: 0.4, aB: -1.1, tF: 0.9, kF: -1.5, tB: -0.2, kB: -0.6, roll: f.jumps === 0 && t < 22 ? -(t / 22) * PI * 2 : 0 })
    return pose({ l: -0.05, aF: 1.9, eF: 0.5, aB: -1.7, tF: 0.45, kF: -0.7, tB: -0.3, kB: -0.45 })
  }
  if (s === 'attack') {
    const mv = f.move, [wind, hit] = ATTACKS[mv.anim] || ATTACKS.punch
    let p
    if (t < mv.start) p = wind
    else if (t < mv.start + mv.active + 3) p = hit
    else { const k = Math.min(1, (t - mv.start - mv.active - 3) / Math.max(1, mv.rec - 3)); p = {}; for (const key in BASE) p[key] = hit[key] + (BASE[key] - hit[key]) * k * k }
    p = { ...p }
    const live = t >= mv.start && t < mv.start + mv.active
    if (mv.anim === 'whirl' && live) p.twist = (t - mv.start) * 0.75
    if (mv.anim === 'spin' && live) p.roll = -(t - mv.start) / mv.active * PI * 2
    if (mv.anim === 'flip' && live) p.roll = (t - mv.start) / mv.active * 1.6
    if (f.charge > 0) p.y += Math.sin(time * 60) * 0.015
    return p
  }
  if (s === 'hit') return pose({ l: -0.6, h: -0.4, aF: 2.2, eF: 0.3, aB: -2, tF: 0.9, kF: -0.8, tB: 0.2, roll: Math.hypot(f.kx, f.ky) > 16 ? t * 0.32 : 0 })
  if (s === 'shield') return pose({ l: 0.25, y: -0.2, aF: 1.2, eF: 1.9, aB: 0.9, eB: 1.9, tF: 0.7, kF: -1.2, tB: -0.3, kB: -1 })
  if (s === 'dodge') return pose({ l: 0.7, y: -0.3, tF: 1.3, kF: -2, tB: 0.9, kB: -1.9, aF: 0.8, aB: 0.6, roll: f.air ? 0 : -t / 26 * PI * 2 * (f.dodgeDir * f.facing || 0) })
  if (s === 'dizzy') return pose({ l: Math.sin(time * 5) * 0.2, h: Math.sin(time * 7) * 0.3, aF: 0.1, eF: 0.1, aB: -0.1, eB: 0.1, y: -0.14, tF: 0.4, kF: -0.6 })
  if (s === 'lag') return pose({ y: -0.3, l: 0.35, tF: 0.9, kF: -1.6, tB: 0.3, kB: -1.5, aF: 0.6, aB: -0.6 })
  if (s === 'ledge') return pose({ aF: 3.0, eF: 0.2, aB: 2.85, eB: 0.3, tF: 0.1 + Math.sin(time * 2) * 0.1, kF: -0.3, tB: -0.2, l: -0.05 })
  if (s === 'squat') return pose({ y: -0.26, l: 0.2, tF: 0.9, kF: -1.6, tB: 0.3, kB: -1.5, aF: -0.5, aB: -0.8 })
  if (s === 'holding') return pose({ aF: 1.45, eF: 0.2, aB: f.pummel > 7 ? -0.6 : 1.3, eB: f.pummel > 7 ? 2 : 0.3, l: 0.2, tF: 0.6, kF: -0.6, tB: -0.4 })
  if (s === 'grabbed') return pose({ l: -0.3, h: -0.2, aF: 0.2, aB: -0.2, tF: 0.5 + Math.sin(time * 20) * 0.3, tB: 0.5 - Math.sin(time * 20) * 0.3, kF: -0.8, kB: -0.8 })
  if (s === 'cheer') return pose({ aF: 2.8 + Math.sin(time * 9) * 0.3, eF: 0.3, aB: -2.6, l: -0.08, y: Math.abs(Math.sin(time * 6)) * 0.12, h: 0.15 })
  const br = Math.sin(time * 2.6 + f.i * 2)
  return pose({ l: 0.07 + br * 0.015, y: br * 0.022 - 0.02, aF: 0.4 + br * 0.06, aB: -0.2 - br * 0.05 })
}

/** A fighter model you can pose. */
export function buildFighter(def, alt = false, outline = true) {
  const d = DIMS[def.id], { P, main, pale } = parts(def.id, alt, def.color)
  const mat = litMaterial({ rim: 0.55, spec: 0.22, fog: 0 }), ink = outlineMaterial(0.028)
  const root = new THREE.Group(), body = new THREE.Group(), hips = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group()
  const outlines = []
  const skin = (group, builder) => {
    if (builder.empty) return
    const g = builder.build(), mesh = new THREE.Mesh(g, mat), edge = new THREE.Mesh(g, ink)
    edge.visible = outline; outlines.push(edge); group.add(mesh, edge)
  }
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g }
  root.add(body); body.position.y = 1; body.add(hips); hips.position.y = d.hip - 1
  hips.add(torso); torso.add(head); head.position.set(0, d.torso, 0)
  skin(hips, P.hips); skin(torso, P.torso); skin(head, P.head)
  const rig = { hips, torso, head }
  for (const [side, z] of [['F', 1], ['B', -1]]) {
    const th = joint(hips, 0, 0, z * d.legW), sh = joint(th, 0, -d.thigh, 0)
    const up = joint(torso, 0, d.torso - 0.1, z * d.sh), fo = joint(up, 0, -d.upper, 0)
    skin(th, P['thigh' + side]); skin(sh, P['shin' + side]); skin(up, P['upper' + side]); skin(fo, P['fore' + side])
    Object.assign(rig, { ['th' + side]: th, ['sh' + side]: sh, ['up' + side]: up, ['fo' + side]: fo })
  }
  // Scarf or cape: a chain that trails behind whatever the body does.
  const chain = []
  const tail = { linnet: main, vesper: main, kestra: main, fennel: '#d8483f', tamsin: '#ffd45a', marrow: '#27305a', juniper: '#ff7a3d', rook: main }[def.id]
  if (tail) {
    const col = tail
    let parent = torso
    for (let i = 0; i < 5; i++) {
      const j = new THREE.Group()
      j.position.set(i ? -0.17 : -0.18, i ? 0 : d.torso - 0.02, 0); parent.add(j)
      const m = new Builder().add(box(0.2, 0.05, (def.id === 'marrow' ? 0.5 : 0.2) - i * 0.02), i % 2 ? mix(col, '#ffffff', 0.12) : col, { p: [-0.09, 0, 0] }).mesh(mat)
      j.add(m); chain.push(j); parent = j
    }
  }
  const cur = { ...BASE }
  let yaw = 0, squash = 0, wasDown = true
  return {
    root, mat, main, pale, color: rgb(main), height: 2,
    hand: rig.foF, foot: rig.shF, handLen: d.fore + (def.id === 'marrow' ? 0.45 : 0.1), footLen: d.shin,
    setOutline(on) { for (const o of outlines) o.visible = on },
    /** Ease toward the pose. rate is per second; attacks snap faster than walking. */
    apply(p, f, dt, time) {
      const fast = f.state === 'attack' || f.state === 'hit'
      const k = 1 - Math.exp(-dt * (fast ? 34 : 17))
      for (const key in BASE) if (key !== 'roll' && key !== 'twist') cur[key] += (p[key] - cur[key]) * k
      cur.roll = p.roll; cur.twist = p.twist
      const want = f.facing > 0 ? -0.5 : PI + 0.5
      yaw += (want - yaw) * (1 - Math.exp(-dt * 26))
      root.rotation.y = yaw + cur.twist
      body.rotation.z = cur.roll
      // Squash on landing, stretch on the way up and down: bodies read as soft and springy.
      const down = f.grounded !== false, fall = (f.vy || 0) + (f.ky || 0)
      if (down && !wasDown) squash = -0.2
      if (f.state === 'squat') squash = Math.min(squash, -0.12)
      wasDown = down
      squash += ((down || f.state === 'hit' || f.state === 'ledge' ? 0 : Math.max(-0.05, Math.min(0.14, Math.abs(fall) * 0.0075))) - squash) * (1 - Math.exp(-dt * 14))
      body.scale.set(1 - squash * 0.55, 1 + squash, 1 - squash * 0.55)
      body.position.y = 1 + squash
      hips.position.y = d.hip - 1 + cur.y
      torso.rotation.z = -cur.l; head.rotation.z = cur.l * 0.6 + cur.h
      rig.upF.rotation.z = cur.aF; rig.foF.rotation.z = cur.eF
      rig.upB.rotation.z = cur.aB; rig.foB.rotation.z = cur.eB
      rig.thF.rotation.z = cur.tF; rig.shF.rotation.z = cur.kF
      rig.thB.rotation.z = cur.tB; rig.shB.rotation.z = cur.kB
      if (def.id === 'nim') torso.rotation.y = Math.sin(time * (f.grounded === false ? 18 : 4)) * (f.grounded === false ? 0.3 : 0.08)
      rig.upF.rotation.x = f.state === 'air' || f.state === 'hit' ? -0.35 : -0.08
      rig.upB.rotation.x = -rig.upF.rotation.x
      const speed = Math.min(1, Math.hypot(f.vx + f.kx, f.vy + f.ky) / 12)
      for (let i = 0; i < chain.length; i++) {
        const droop = (1 - speed) * (i ? 0.2 : 0.9) - Math.max(-0.3, Math.min(0.3, (f.vy + f.ky) * 0.02))
        chain[i].rotation.z = droop + Math.sin(time * (5 + speed * 9) - i * 1.1) * (0.08 + speed * 0.14) - (i ? 0 : -cur.l)
      }
    },
  }
}
