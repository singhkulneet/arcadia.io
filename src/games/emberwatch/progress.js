// Stars, scores, achievements and daily challenges, all read from the save. See "Progress" in INTERFACES.md.
const all = o => Object.values(o || {}).flat().map(x => x || 0), stars = d => all(d.stars).reduce((a, b) => a + b, 0)
const held = d => Object.values(d.stars || {}).filter(s => s.some(Boolean)).length
export default {
  stars: { max: 81, of: stars, text: 'Hold each of the 9 hearths on Fun, Hard and Brutal. The more warmth you keep, the more stars, up to 3 each time.' },
  scores: [{ id: 'wave', label: 'Most waves held', of: d => Math.max(0, ...all(d.best)) }],
  stats: [{ id: 'maps', label: 'Maps held', of: held }, { id: 'keepsakes', label: 'Keepsake levels', of: d => all(d.perks).reduce((a, b) => a + b, 0) }],
  goals: [
    { id: 'ten', title: 'Through the night', text: 'Hold 10 waves', of: d => Math.max(0, ...all(d.best)), goal: 10 },
    { id: 'map', title: 'Morning', text: 'Hold a map to the end', of: held, goal: 1 },
    { id: 'maps', title: 'Four fires', text: 'Hold 4 maps', of: held, goal: 4 },
    { id: 'allmaps', title: 'Six fires', text: 'Hold 6 maps', of: held, goal: 6 },
    { id: 'sunrise', title: 'Sunrise', text: 'Hold all 9 hearths and end the Long Night', of: held, goal: 9 },
    { id: 'kindled', title: 'Kindled', text: 'Kindle 5 towers past their final form', of: d => d.kindles || 0, goal: 5 },
    { id: 'notes', title: 'Naturalist', text: 'Meet all 14 kinds of Rime', of: d => (d.met || []).length, goal: 14 },
    { id: 'fox', title: 'Old friend', text: 'Raise Cinder to level 5', of: d => (d.fox > 1 ? d.fox : 0), goal: 5 },
    { id: 'endless', title: 'Longest winter', text: 'Hold 40 waves in one watch', of: d => Math.max(0, ...all(d.best)), goal: 40 },
    { id: 'stars', title: 'Clear sky', text: 'Earn 18 stars', of: stars, goal: 18 },
    { id: 'brutal', title: 'Ice in the blood', text: 'Hold a map on Brutal', of: d => Object.values(d.stars || {}).filter(s => s[2]).length, goal: 1 },
  ],
  daily: [{ id: 'waves', text: 'Hold 10 waves', of: d => (d.run ? d.run.wave : 0), goal: 10 }, { id: 'waves2', text: 'Hold 15 waves', of: d => (d.run ? d.run.wave : 0), goal: 15 }],
}
