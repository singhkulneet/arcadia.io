// The Lamplight League: every club, town, ground, player and line here is made up.

export const RATINGS = ['pace', 'shot', 'pass', 'tackle']
export const RATING_NAMES = { pace: 'Pace', shot: 'Shot', pass: 'Pass', tackle: 'Tackle', keep: 'Saves' }
export const ROLES = ['GK', 'AN', 'LW', 'RW', 'PV']
export const ROLE_NAMES = { GK: 'Keeper', AN: 'Anchor', LW: 'Left wing', RW: 'Right wing', PV: 'Pivot' }

// pattern: how the shirt is painted. emblem: the shape inside the crest. power 0 (underdog) to 3 (favourite).
export const TEAMS = [
  { id: 'lamplighters', town: 'Harrowmere', name: 'Lamplighters', abbr: 'HAR', main: '#f2a81d', alt: '#14213f', trim: '#fff2cf', pattern: 'plain', emblem: 'lamp', shape: 'shield', ground: 'Wick Lane', sky: '#131a3a', power: 2, style: 'pass' },
  { id: 'herons', town: 'Saltmarsh', name: 'Herons', abbr: 'SMH', main: '#128c86', alt: '#f1f7f4', trim: '#0b3b44', pattern: 'hoops', emblem: 'wave', shape: 'round', ground: 'The Reedbed', sky: '#0e2630', power: 1, style: 'pace' },
  { id: 'rivets', town: 'Coldbridge', name: 'Rivets', abbr: 'CBR', main: '#3f6fb4', alt: '#f0842c', trim: '#e9eef7', pattern: 'halves', emblem: 'bolt', shape: 'hex', ground: 'Rivet Yard', sky: '#141c2c', power: 3, style: 'tackle' },
  { id: 'moths', town: 'Vesper Hill', name: 'Moths', abbr: 'VSP', main: '#8a6fd1', alt: '#22202c', trim: '#f0e6ff', pattern: 'stripes', emblem: 'wing', shape: 'diamond', ground: 'Dusk Court', sky: '#1d1436', power: 1, style: 'shot' },
  { id: 'goats', town: 'Quarry Vale', name: 'Goats', abbr: 'QRV', main: '#2f7d43', alt: '#efe6cc', trim: '#17301d', pattern: 'plain', emblem: 'peak', shape: 'shield', ground: 'The Ledge', sky: '#10241c', power: 0, style: 'tackle' },
  { id: 'hounds', town: 'Tannery Row', name: 'Hounds', abbr: 'TRH', main: '#7d1f2e', alt: '#e5b53a', trim: '#f7e9c6', pattern: 'stripes', emblem: 'fang', shape: 'round', ground: 'Hide Street Cage', sky: '#27131a', power: 2, style: 'shot' },
  { id: 'kites', town: 'Kestrel Point', name: 'Kites', abbr: 'KSP', main: '#58b7e8', alt: '#d2353b', trim: '#ffffff', pattern: 'halves', emblem: 'kite', shape: 'diamond', ground: 'Windbreak', sky: '#102a44', power: 1, style: 'pace' },
  { id: 'coppers', town: 'Mintgate', name: 'Coppers', abbr: 'MNT', main: '#c8702e', alt: '#1b1a1d', trim: '#ffd9a8', pattern: 'hoops', emblem: 'coin', shape: 'round', ground: 'The Counting House', sky: '#231812', power: 3, style: 'pass' },
  { id: 'bargemen', town: 'Brinewater', name: 'Bargemen', abbr: 'BRW', main: '#1d2f6b', alt: '#f4cf2e', trim: '#f4f1e0', pattern: 'plain', emblem: 'anchor', shape: 'shield', ground: 'Lock Nine', sky: '#0d1730', power: 0, style: 'pass' },
  { id: 'sparks', town: 'Emberfield', name: 'Sparks', abbr: 'EMB', main: '#d8332a', alt: '#18181b', trim: '#ffcf4a', pattern: 'halves', emblem: 'spark', shape: 'hex', ground: 'The Hearth', sky: '#2a1210', power: 2, style: 'shot' },
  { id: 'larks', town: 'Thistledown', name: 'Larks', abbr: 'THL', main: '#6a2c8c', alt: '#9fd356', trim: '#f3ecf8', pattern: 'hoops', emblem: 'star', shape: 'diamond', ground: 'Lark Rise', sky: '#1c1230', power: 0, style: 'pace' },
  { id: 'ferns', town: 'Glasshouse Lane', name: 'Ferns', abbr: 'GLF', main: '#19a56a', alt: '#f06fa2', trim: '#f2fff8', pattern: 'stripes', emblem: 'leaf', shape: 'hex', ground: 'The Conservatory', sky: '#0f2a26', power: 1, style: 'tackle' },
]
export const teamById = id => TEAMS.find(t => t.id === id) || TEAMS[0]
export const fullName = t => `${t.town} ${t.name}`

const FIRST = ['Ansel', 'Bram', 'Cato', 'Dax', 'Emmet', 'Finn', 'Gus', 'Hale', 'Idris', 'Jory', 'Kasim', 'Lio', 'Mako', 'Niko', 'Osei', 'Pax', 'Quill', 'Rafi', 'Silas', 'Tavi', 'Ugo', 'Vito', 'Wren', 'Yusef', 'Zeke', 'Arlo', 'Benno', 'Cruz', 'Dario', 'Elio', 'Faro', 'Gael', 'Hugo', 'Ilan', 'Joss', 'Keo', 'Lucan', 'Milo', 'Nuri', 'Orrin', 'Paco', 'Remy', 'Sami', 'Teo', 'Ulrik', 'Vann', 'Wim', 'Xavi', 'Yann', 'Zoran']
const LAST = ['Ashgrove', 'Bellwether', 'Carrow', 'Dunmore', 'Eastlake', 'Farrowby', 'Gantry', 'Hollin', 'Ivers', 'Jesmond', 'Kettle', 'Lorimer', 'Marchetti-Vale', 'Norcott', 'Oduya-Reyes', 'Penhallow', 'Quenby', 'Rookwood', 'Sallow', 'Thackery', 'Umber', 'Varga-Lind', 'Wexcombe', 'Yarrow', 'Zielonka', 'Abara', 'Brask', 'Corvane', 'Delamere', 'Eskdale', 'Fontaine-Okoro', 'Grimsdyke', 'Halloran', 'Imre', 'Jarrah', 'Kovari', 'Larkspur', 'Mbeki-Stone', 'Nakano-Bell', 'Ostrander', 'Pellam', 'Quintrell', 'Ravel', 'Sorrel', 'Tidwell', 'Ulverston', 'Vasko', 'Winslade', 'Xenakis-Moor', 'Yeoman', 'Zubiri-Hale', 'Amberley', 'Blackthorn', 'Cresswell-Diallo', 'Dovecote', 'Elmhirst', 'Fennimore', 'Greaves-Tanaka', 'Hartsop', 'Inglewood']
const SKIN = ['#f1c7a3', '#d9a47c', '#b97e56', '#8f5b3a', '#6b4128', '#4d2e1d', '#e8b48e', '#a56c45']
const HAIR = ['#17100c', '#2b1a10', '#4a2d17', '#7a4a21', '#c9a15a', '#101010', '#8d8d92', '#a8482a']
const NUMBERS = [1, 4, 7, 11, 9]

export function seeded(seed) {
  let s = (seed >>> 0) % 2147483647 || 1
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

const SHAPES = {
  GK: { pace: 52, shot: 40, pass: 62, tackle: 50, keep: 70, h: 1.9 },
  AN: { pace: 62, shot: 56, pass: 68, tackle: 76, h: 1.86 },
  LW: { pace: 76, shot: 66, pass: 70, tackle: 56, h: 1.76 },
  RW: { pace: 74, shot: 68, pass: 72, tackle: 56, h: 1.78 },
  PV: { pace: 70, shot: 78, pass: 62, tackle: 50, h: 1.84 },
}
export const BOOST_STEP = 2, BOOST_MAX = 10
const clampRating = v => Math.max(30, Math.min(99, Math.round(v)))

const cache = new Map()
/** The five players of a club. boosts is { playerId: { pace: 4 } } from training. */
export function squad(teamId, boosts) {
  let base = cache.get(teamId)
  if (!base) {
    const ti = TEAMS.findIndex(t => t.id === teamId), team = TEAMS[ti], r = seeded(977 + ti * 131)
    base = ROLES.map((role, i) => {
      const shape = SHAPES[role], def = { id: `${teamId}-${i}`, role, num: NUMBERS[i] }
      def.first = FIRST[(ti * 5 + i * 7 + Math.floor(r() * 3)) % FIRST.length]
      def.last = LAST[(ti * 5 + i) % LAST.length]
      for (const k of [...RATINGS, 'keep']) {
        if (shape[k] == null) continue
        def[k] = clampRating(shape[k] + team.power * 3.2 + (team.style === k ? 6 : 0) + (r() - 0.5) * 9)
      }
      def.height = shape.h + (r() - 0.5) * 0.12
      def.skin = SKIN[Math.floor(r() * SKIN.length)]
      def.hair = HAIR[Math.floor(r() * HAIR.length)]
      def.style = Math.floor(r() * 4) // 0 short, 1 full, 2 flat top, 3 shaved
      def.band = r() < 0.2
      return def
    })
    cache.set(teamId, base)
  }
  if (!boosts) return base
  return base.map(d => {
    const b = boosts[d.id]
    if (!b) return d
    const out = { ...d }
    for (const k in b) if (out[k] != null) out[k] = clampRating(out[k] + b[k])
    return out
  })
}

export const overall = d => Math.round(d.role === 'GK' ? d.keep * 0.75 + d.pass * 0.25 : (d.pace + d.shot + d.pass + d.tackle) / 4)
export const teamRating = (teamId, boosts) => { const s = squad(teamId, boosts); return Math.round(s.reduce((n, d) => n + overall(d), 0) / s.length) }

/** Kits that can be told apart: the visitors change when the two main colours are close. */
function lum(hex) { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255 }
function far(a, b) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16)
  return Math.abs((x >> 16) - (y >> 16)) + Math.abs(((x >> 8) & 255) - ((y >> 8) & 255)) + Math.abs((x & 255) - (y & 255))
}
export function kits(home, away) {
  const h = { shirt: home.main, second: home.alt, shorts: home.alt, socks: home.main, trim: home.trim, pattern: home.pattern }
  let a = { shirt: away.main, second: away.alt, shorts: away.alt, socks: away.main, trim: away.trim, pattern: away.pattern }
  if (far(home.main, away.main) < 190) {
    const light = lum(home.main) < 0.55
    a = { shirt: light ? '#f2f3f7' : '#1b1d26', second: away.main, shorts: light ? '#f2f3f7' : '#1b1d26', socks: away.main, trim: away.main, pattern: away.pattern === 'plain' ? 'plain' : away.pattern }
  }
  const keeper = c => ({ shirt: c, second: c, shorts: '#15161c', socks: c, trim: '#ffffff', pattern: 'plain' })
  const pick = avoid => ['#c7f03a', '#ff7a1a', '#f24fd0', '#32e0d0'].find(c => avoid.every(x => far(c, x) > 200)) || '#c7f03a'
  const hk = pick([h.shirt, a.shirt]), ak = pick([h.shirt, a.shirt, hk])
  return [{ ...h, keeper: keeper(hk), text: lum(h.shirt) > 0.6 ? '#14161f' : '#ffffff' }, { ...a, keeper: keeper(ak), text: lum(a.shirt) > 0.6 ? '#14161f' : '#ffffff' }]
}

// %s is a player's surname, %t a club's name.
export const CALLS = {
  kickoff: ['Under the lamps, away we go.', 'The cage is rattling. Here we go.', '%t get us started.'],
  goal: ['%s! Buried it!', 'Goal! %s with the finish.', '%s finds the corner!', 'In off the lamplight! %s scores.', 'What a strike from %s!', '%s makes the net dance.'],
  tap: ['%s can not miss from there.', 'Easy as you like for %s.'],
  long: ['%s from way out! Take a bow.', 'From distance! %s lets fly and it flies in.'],
  late: ['%s at the death!', 'Late, late drama. %s!'],
  own: ['Oh no. %s turns it into the wrong net.'],
  save: ['Saved by %s!', '%s gets a glove to it.', 'Big hands from %s.', '%s says no.'],
  catch: ['%s gathers it.', 'Safe in the arms of %s.'],
  post: ['Off the frame!', 'The woodwork rings!', 'Inches. It comes back off the post.'],
  wall: ['Off the boards and still alive.', 'The cage keeps it in.'],
  wide: ['Into the fence from %s.', '%s drags it wide.', 'Over the bar and into the netting.'],
  tackle: ['%s wins it clean.', 'Lovely tackle by %s.', '%s nicks it away.'],
  block: ['Blocked by %s.', '%s throws a leg in.'],
  foul: ['%s goes through the back. Free kick.', 'Late from %s. The whistle goes.'],
  penalty: ['Penalty! %s brought the runner down in the area.'],
  pass: ['%t are knocking it around.', 'Patient from %t.'],
  half: ['Half time under the lamps.'],
  full: ['Full time. The lamps can cool.'],
  sudden: ['Next goal wins, and the keepers are tiring.'],
  press: ['%t are swarming.', 'No time on the ball here.'],
  beat: ['%s leaves the tackle behind.', 'Quick feet from %s!', '%s dances past.'],
  header: ['%s gets up to meet it!', 'Headed goalwards by %s.'],
  volley: ['%s hits it before it drops!', 'On the volley from %s.'],
  headed: ['%s rises and nods it in!', 'A header! %s was up highest.'],
  volleyed: ['%s, first time, on the volley! Unstoppable.', 'It never touched the floor. %s!'],
  curled: ['%s bends it round the keeper!', 'Curled in by %s. That is lovely.'],
}
