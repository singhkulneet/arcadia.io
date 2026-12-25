// Lantern Quarrel: archers, arenas, charms. Everything here is original.
export const T = 40, COLS = 32, ROWS = 18, W = COLS * T, H = ROWS * T

export const ARCHERS = [
  { id: 'cinder', name: 'Cinder', light: '#ffa04a', coat: '#b8452f', trim: '#ffd29a' },
  { id: 'brine', name: 'Brine', light: '#57d8ff', coat: '#24618f', trim: '#bff1ff' },
  { id: 'sorrel', name: 'Sorrel', light: '#8df26a', coat: '#3f7a3b', trim: '#e2ffc4' },
  { id: 'damson', name: 'Damson', light: '#e08bff', coat: '#6b3a8c', trim: '#f4d4ff' },
]

// Each arena is drawn as its left half and mirrored. # stone, S spawn, C charm chest.
const mirror = half => half.map(r => r + [...r].reverse().join(''))

export const ARENAS = [
  {
    id: 'belfry', name: 'The Belfry', note: 'Open ledges under a great clock',
    sky: ['#0b1030', '#2a2350', '#6b3f6a'], stone: ['#4a4564', '#2b2742', '#8d86b8'], moss: '#6a7fb0', ambient: '#6a6f9e', lamp: '#ffc873', weather: 'motes',
    map: mirror([
      '######..........', '#...............', '................', '................',
      '....S.......C...', '..#####.....####', '................', '................',
      '##.....S........', '##....#####.....', '................', '...............C',
      '.............###', '..S.............', '.####...........', '................',
      '........#####...', '######..########',
    ]),
  },
  {
    id: 'kiln', name: 'The Old Kiln', note: 'Brick flues and a hot floor gap',
    sky: ['#1a0a12', '#43151c', '#a0432a'], stone: ['#7a3f35', '#45211f', '#c97c5c'], moss: '#d8602c', ambient: '#8a5a54', lamp: '#ff8a3c', weather: 'embers',
    map: mirror([
      '###.....########', '#...............', '#...............', '......####......',
      '..S.............', '.####.........C.', '..............##', '..............##',
      '........S.....##', '##....#####...##', '##..............', '................',
      '..S.......C.....', '#####....#######', '....#...........', '....#...........',
      '................', '########....####',
    ]),
  },
  {
    id: 'orchard', name: 'Frost Orchard', note: 'Snowy boughs, long falls',
    sky: ['#07182a', '#154058', '#5f9aa8'], stone: ['#5d7385', '#33475a', '#cfe6f2'], moss: '#eaf8ff', ambient: '#7594ac', lamp: '#bfe8ff', weather: 'snow',
    map: mirror([
      '................', '................', '.......C........', '.....#####......',
      '..S.............', '####.........###', '................', '..........S.....',
      '.......#######..', '................', '##..............', '....S..........C',
      '..#####.....####', '................', '................', '.........S......',
      '###....#######..', '###....#######..',
    ]),
  },
  {
    id: 'cistern', name: 'Sunken Cistern', note: 'Tight halls made for ricochets',
    sky: ['#031416', '#0a3134', '#17635c'], stone: ['#2f6a63', '#173c3a', '#7fcbb8'], moss: '#4fd6a8', ambient: '#5a8c86', lamp: '#7dffd0', weather: 'drips',
    map: mirror([
      '#####...########', '#...............', '#...............', '#.S........S....',
      '########....####', '................', '................', '.....C..........',
      '...#####....##..', '................', '.S.............C', '#######......###',
      '................', '................', '.........S......', '#.....########..',
      '#...............', '#####...########',
    ]),
  },
  {
    id: 'mill', name: 'Gale Mill', note: 'High ground, a hard wind and a gap in the floor',
    sky: ['#0d1730', '#3a3560', '#c9785a'], stone: ['#6f5c4c', '#382d2a', '#e0c08c'], moss: '#d0a648', ambient: '#8c8090', lamp: '#ffd98a', weather: 'wind',
    map: mirror([
      '####......######', '................', '................', '...S.......C....',
      '.#####....####..', '................', '................', '#......S........',
      '#....#####....##', '..............##', '................', '..S.........C...',
      '#####.....######', '................', '................', '.......S........',
      '......#####.....', '####......######',
    ]),
  },
  {
    id: 'moonwell', name: 'The Moonwell', note: 'Fall down the well and come out of the sky',
    sky: ['#05040f', '#150f33', '#3a1f5c'], stone: ['#423a68', '#1d1836', '#b0a4ff'], moss: '#8572ff', ambient: '#5f5a92', lamp: '#c9b8ff', weather: 'motes',
    map: mirror([
      '##############..', '#...............', '#...............', '....S...........',
      '..#####......C..', '...........#####', '................', '.......S........',
      '##...######.....', '##..............', '..............S.', '.C...........###',
      '####............', '................', '.......S........', '.....######.....',
      '................', '##############..',
    ]),
  },
]

export const CHARMS = {
  quiver: { name: 'Full quiver', color: '#ffe08a' },
  ember: { name: 'Ember arrows', color: '#ff7a3c' },
  split: { name: 'Split arrows', color: '#ffd23c' },
  skip: { name: 'Skipping arrows', color: '#6ff0d0' },
  ghost: { name: 'Ghost arrows', color: '#b7b2ff' },
  thorn: { name: 'Thorn arrows', color: '#b4e04a' },
  comet: { name: 'Comet arrows', color: '#e8f4ff' },
  ward: { name: 'Paper ward', color: '#fff2d8' },
  wings: { name: 'Moth wings', color: '#ff9ad2' },
}

export const BOTS = [ // by difficulty: fun, hard, brutal
  { think: 0.34, aimError: 0.22, draw: 0.6, rest: 1.8, dodge: 0.08, lead: 0, run: 0.82 },
  { think: 0.18, aimError: 0.08, draw: 0.3, rest: 0.55, dodge: 0.42, lead: 0.6, run: 1 },
  { think: 0.09, aimError: 0.02, draw: 0.18, rest: 0.22, dodge: 0.75, lead: 1, run: 1 },
]
