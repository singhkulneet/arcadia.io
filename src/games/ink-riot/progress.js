// Stars, scores, achievements and daily challenges, all read from the save. See "Progress" in INTERFACES.md.
const pages = d => (d.stars || []).filter(Boolean).length, stars = d => (d.stars || []).reduce((a, b) => a + (b || 0), 0)
export default {
  stars: { max: 63, of: stars, text: 'Up to 3 for each of the 21 tour pages.' },
  scores: [{ id: 'wave', label: 'Best survival wave', of: d => d.wave }, { id: 'combo', label: 'Longest combo', of: d => d.combo || 0 }],
  stats: [{ id: 'pages', label: 'Tour pages cleared', of: pages }, { id: 'kos', label: 'Fighters smudged', of: d => d.kos }, { id: 'wins', label: 'Brawls won', of: d => d.wins }],
  goals: [
    { id: 'first', title: 'First draft', text: 'Clear a tour page', of: pages, goal: 1 },
    { id: 'tour', title: 'Cover to cover', text: 'Clear 12 tour pages', of: pages, goal: 12 },
    { id: 'library', title: 'Lights out', text: 'Clear 15 pages', of: pages, goal: 15 },
    { id: 'editor', title: 'Stet', text: 'Clear all 21 pages', of: pages, goal: 21 },
    { id: 'combo', title: 'Run-on sentence', text: 'Land 8 hits in a row', of: d => d.combo || 0, goal: 8 },
    { id: 'wave', title: 'Ink runs dry', text: 'Clear 10 survival waves', of: d => d.wave, goal: 10 },
    { id: 'kos', title: 'Smudge artist', text: 'Smudge 100 fighters', of: d => d.kos, goal: 100 },
    { id: 'wins', title: 'Bar tab', text: 'Win 10 brawls', of: d => d.wins, goal: 10 },
    { id: 'stars', title: 'Fine lines', text: 'Earn 30 stars', of: stars, goal: 30 },
  ],
  daily: [{ id: 'kos', text: 'Smudge 15 fighters', of: d => d.kos, goal: 15 }, { id: 'wins', text: 'Win 2 brawls', of: d => d.wins, goal: 2 }],
}
