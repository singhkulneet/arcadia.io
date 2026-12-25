// The Northline League: every team, city, player, sponsor and line here is made up.

export const RATINGS = ['spd', 'ins', 'mid', 'thr', 'dnk', 'hnd', 'pas', 'def', 'stl', 'blk', 'reb']
export const RATING_NAMES = { spd: 'Speed', ins: 'Inside', mid: 'Mid-range', thr: 'Three', dnk: 'Dunk', hnd: 'Handles', pas: 'Passing', def: 'Defence', stl: 'Steals', blk: 'Blocks', reb: 'Rebounds' }
export const POSITIONS = ['PG', 'SG', 'SF', 'PF', 'C']

export const TEAMS = [
  { id: 'beacons', city: 'Port Ellery', name: 'Beacons', abbr: 'PEL', main: '#f2b21b', alt: '#14284b', trim: '#ffffff', emblem: 'beam', arena: 'Lantern Pier Pavilion', style: 'thr', power: 1 },
  { id: 'forge', city: 'Cinder Falls', name: 'Forge', abbr: 'CDF', main: '#c4321f', alt: '#1d1b1c', trim: '#ffb23e', emblem: 'anvil', arena: 'The Foundry', style: 'ins', power: 2 },
  { id: 'otters', city: 'Glasswater', name: 'Otters', abbr: 'GLW', main: '#12857f', alt: '#e9f6f2', trim: '#0a3d46', emblem: 'wave', arena: 'Tidehouse', style: 'pas', power: 0 },
  { id: 'owls', city: 'Marrowgate', name: 'Night Owls', abbr: 'MRG', main: '#47297a', alt: '#d9d3ea', trim: '#f0c84a', emblem: 'moon', arena: 'Belfry Hall', style: 'def', power: 3 },
  { id: 'scorpions', city: 'Red Mesa', name: 'Scorpions', abbr: 'RDM', main: '#e26a1b', alt: '#3a1f14', trim: '#ffe2ae', emblem: 'sun', arena: 'Kiln Dome', style: 'spd', power: 2 },
  { id: 'yetis', city: 'Northpine', name: 'Yetis', abbr: 'NPN', main: '#2f6fd1', alt: '#f4f8ff', trim: '#0e2a5c', emblem: 'peak', arena: 'Frost Barn', style: 'reb', power: 1 },
  { id: 'mantas', city: 'Neon Bay', name: 'Mantas', abbr: 'NBY', main: '#e0338f', alt: '#101233', trim: '#38e0e8', emblem: 'wing', arena: 'Aurora Deck', style: 'dnk', power: 3 },
  { id: 'badgers', city: 'Ashcombe', name: 'Badgers', abbr: 'ASH', main: '#2d6a3b', alt: '#efe8d4', trim: '#1b1b1b', emblem: 'claw', arena: 'Old Mill Court', style: 'mid', power: 0 },
]
export const teamById = id => TEAMS.find(t => t.id === id) || TEAMS[0]
// Old grudges: each club has one opponent it would rather beat than any other.
export const RIVALS = { beacons: 'forge', forge: 'beacons', otters: 'mantas', mantas: 'otters', owls: 'badgers', badgers: 'owls', scorpions: 'yetis', yetis: 'scorpions' }

const FIRST = ['Dax', 'Teo', 'Rafi', 'Jory', 'Cato', 'Emmet', 'Kasim', 'Lio', 'Bram', 'Niko', 'Osei', 'Pax', 'Silas', 'Tavi', 'Wren', 'Arlo', 'Cruz', 'Ilan', 'Mako', 'Zeke', 'Rune', 'Corin', 'Juno', 'Ansel', 'Keo', 'Lucan', 'Orrin', 'Vito', 'Yusef', 'Zane', 'Hollis', 'Idris']
const LAST = ['Vantrell', 'Okonta', 'Marrow', 'Quillby', 'Dessaro', 'Hale', 'Brightman', 'Sorrel', 'Kettering', 'Mbeki', 'Lindqvist', 'Ferro', 'Daventry', 'Oduya', 'Pellam', 'Rookwood', 'Santero', 'Tidwell', 'Ulverston', 'Varga', 'Whitlock', 'Yarrow', 'Castell', 'Ambler', 'Novak-Reyes', 'Ibarra', 'Fenwick', 'Galloway', 'Harrowgate', 'Jessup', 'Kovari', 'Larkspur', 'Menon', 'Nakamura', 'Ostrander', 'Pryce', 'Quintero', 'Ravel', 'Stroud', 'Thorne', 'Umeh', 'Vasko', 'Winslade', 'Zielinski', 'Abara', 'Belrose', 'Corvane', 'Delacourt']
const SKIN = ['#f1c7a3', '#d9a47c', '#b97e56', '#8f5b3a', '#6b4128', '#4d2e1d', '#e8b48e', '#a56c45']
const HAIR = ['#17100c', '#2b1a10', '#4a2d17', '#7a4a21', '#c9a15a', '#101010', '#8d8d92']

export function seeded(seed) {
  let s = (seed >>> 0) % 2147483647 || 1
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

// Point guard, shooting guard, small forward, power forward, centre, then three from the bench.
const SHAPES = [
  { pos: 'PG', h: 1.86, spd: 82, ins: 66, mid: 74, thr: 74, dnk: 45, hnd: 84, pas: 84, def: 68, stl: 74, blk: 30, reb: 40 },
  { pos: 'SG', h: 1.93, spd: 76, ins: 68, mid: 78, thr: 80, dnk: 64, hnd: 72, pas: 64, def: 68, stl: 66, blk: 40, reb: 48 },
  { pos: 'SF', h: 1.99, spd: 72, ins: 74, mid: 74, thr: 70, dnk: 76, hnd: 66, pas: 62, def: 74, stl: 62, blk: 55, reb: 64 },
  { pos: 'PF', h: 2.05, spd: 64, ins: 80, mid: 66, thr: 52, dnk: 78, hnd: 50, pas: 54, def: 74, stl: 48, blk: 70, reb: 80 },
  { pos: 'C', h: 2.12, spd: 56, ins: 84, mid: 56, thr: 30, dnk: 82, hnd: 40, pas: 50, def: 78, stl: 40, blk: 82, reb: 86 },
  { pos: 'PG', h: 1.83, spd: 80, ins: 58, mid: 68, thr: 70, dnk: 35, hnd: 76, pas: 76, def: 62, stl: 66, blk: 25, reb: 36 },
  { pos: 'SF', h: 1.97, spd: 70, ins: 68, mid: 68, thr: 68, dnk: 64, hnd: 60, pas: 56, def: 68, stl: 58, blk: 48, reb: 58 },
  { pos: 'C', h: 2.08, spd: 55, ins: 74, mid: 52, thr: 35, dnk: 70, hnd: 38, pas: 46, def: 70, stl: 38, blk: 70, reb: 76 },
]

/** The eight players of a team. Always the same for a team; `boosts` is what season training added. */
export function roster(teamId, boosts) {
  const t = TEAMS.findIndex(x => x.id === teamId), team = TEAMS[t]
  const r = seeded(7919 * (t + 3))
  const used = new Set()
  return SHAPES.map((shape, i) => {
    let ln = (t * 6 + i * 11 + Math.floor(r() * 5)) % LAST.length
    while (used.has(ln)) ln = (ln + 1) % LAST.length
    used.add(ln)
    const p = {
      id: `${teamId}-${i}`, slot: i, pos: shape.pos,
      first: FIRST[Math.floor(r() * FIRST.length)], last: LAST[ln],
      num: (i * 7 + t * 3 + 1 + Math.floor(r() * 5)) % 56,
      height: shape.h + (r() - 0.5) * 0.06,
      skin: SKIN[Math.floor(r() * SKIN.length)], hair: HAIR[Math.floor(r() * HAIR.length)], style: Math.floor(r() * 4), band: r() < 0.28,
    }
    for (const k of RATINGS) {
      let v = shape[k] + (team.power - 1.5) * 2.4 + (r() - 0.5) * 12
      if (k === team.style) v += 7
      if (i === t % 5 && (k === team.style || k === 'spd' || k === 'mid')) v += 6 // each side has one star
      p[k] = Math.round(Math.max(20, Math.min(96, v + ((boosts && boosts[p.id] && boosts[p.id][k]) || 0))))
    }
    return p
  })
}

export const overall = p => {
  const w = { PG: { spd: 2, mid: 1, thr: 2, hnd: 2, pas: 2, def: 1, stl: 1 }, SG: { spd: 1, mid: 2, thr: 2, hnd: 1, def: 1, ins: 1 }, SF: { spd: 1, mid: 1, thr: 1, ins: 1, dnk: 1, def: 2, reb: 1 }, PF: { ins: 2, dnk: 1, def: 2, reb: 2, blk: 1 }, C: { ins: 2, dnk: 1, def: 2, reb: 2, blk: 2 } }[p.pos]
  let s = 0, n = 0
  for (const k in w) { s += p[k] * w[k]; n += w[k] }
  return Math.min(99, Math.round(s / n + 5))
}

export const teamRating = (id, boosts) => Math.round(roster(id, boosts).slice(0, 5).reduce((s, p) => s + overall(p), 0) / 5)

export const SPONSORS = ['KOVA COLA', 'BRIGHTLINE BANK', 'PUFFIN AIR', 'ZEPHYR SHOES', 'MOSSY OATS', 'VOLTA BIKES', 'HARBOR & PINE', 'GLOWTAIL ARCADE']

// The arena announcer. %s is the player's last name, %t the team name.
export const CALLS = {
  three: ['%s from downtown!', 'Three! %s had all day.', '%s lets it fly. Good!', 'Splash from %s.', 'Way out there, %s!'],
  swish: ['Nothing but net.', '%s, clean as you like.', 'Pure from %s.', '%s gets it to drop.'],
  bucket: ['%s with the bucket.', 'Count it for %s.', '%s scores for the %t.', 'Good touch from %s.'],
  layup: ['%s kisses it off the glass.', 'Easy two for %s.', '%s weaves in and lays it up.'],
  dunk: ['%s throws it down!', 'HAMMERED home by %s!', 'The rim is still shaking! %s!', '%s flies in for the slam!'],
  block: ['%s says no!', 'Rejected by %s!', 'Not today, says %s.', '%s swats it away!'],
  steal: ['%s picks the pocket!', 'Stolen by %s!', '%s jumps the lane!'],
  miss: ['Off the iron.', 'No good from %s.', 'Rattles out.', '%s comes up short.'],
  foul: ['Foul on %s.', 'Whistle. %s was all arm.', '%s gets called for it.'],
  andone: ['And one! %s through the contact!', 'Counts, plus the foul! %s!'],
  clock: ['Shot clock violation.', 'Too slow! Shot clock.'],
  oob: ['Out of bounds.', 'That one finds the front row.'],
  run: ['The %t are on a run!', 'This place is shaking for the %t!'],
  buzzer: ['AT THE BUZZER! %s!!', '%s beats the horn!'],
  hot: ['%s is heating up!', '%s can\'t miss right now!', 'Somebody guard %s!'],
  airball: ['Airball from %s!', 'That hit nothing at all.', '%s draws nothing but air.'],
  screen: ['%s comes up to set the screen.', 'Pick and roll, %s the screener.'],
  rattle: ['%s gets the friendly roll.', 'In and out and in again for %s!'],
}
