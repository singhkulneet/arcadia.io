// Stars, scores, achievements and daily challenges, all read from the save. See "Progress" in INTERFACES.md.
const count = o => Object.keys(o || {}).length, sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0)
export default {
  stars: { max: 60, of: d => sum(d.done), text: 'Win each of the 20 career events: 1 star on Fun, 2 on Hard, 3 on Brutal.' },
  scores: [{ id: 'cash', label: 'Most cash held', money: true, of: d => d.cash }, { id: 'rep', label: 'Reputation', of: d => d.rep || 0 }],
  stats: [{ id: 'races', label: 'Races driven', of: d => d.races }, { id: 'wins', label: 'Races won', of: d => d.wins }, { id: 'cars', label: 'Cars owned', of: d => count(d.owned) }],
  goals: [
    { id: 'first', title: 'Off the line', text: 'Win a career event', of: d => count(d.done), goal: 1 },
    { id: 'five', title: 'Known in Vesper Harbor', text: 'Win 5 career events', of: d => count(d.done), goal: 5 },
    { id: 'career', title: 'Harbor legend', text: 'Win 15 career events', of: d => count(d.done), goal: 15 },
    { id: 'port', title: 'Paid in full', text: 'Win all 20 career events', of: d => count(d.done), goal: 20 },
    { id: 'rep', title: 'Headliner', text: 'Reach 4,800 reputation', of: d => d.rep || 0, goal: 4800 },
    { id: 'grudges', title: 'Even with everyone', text: 'Finish ahead of 8 different regulars', of: d => Object.values(d.vs || {}).filter(v => v && v[0] > 0).length, goal: 8 },
    { id: 'hard', title: 'No safety net', text: 'Win 5 events on Hard or above', of: d => Object.values(d.done || {}).filter(x => x > 1).length, goal: 5 },
    { id: 'garage', title: 'Room for one more', text: 'Own 3 cars', of: d => count(d.owned), goal: 3 },
    { id: 'tracks', title: 'Local knowledge', text: 'Set a lap time on 6 courses', of: d => count(d.best), goal: 6 },
    { id: 'cup', title: 'Silverware', text: 'Finish a cup in the top three', of: d => Object.values(d.cups || {}).filter(x => x <= 3).length, goal: 1 },
    { id: 'ghost', title: 'Chasing yourself', text: 'Set a time-trial ghost on 3 courses', of: d => count(d.ghost), goal: 3 },
    { id: 'wins', title: 'Creature of habit', text: 'Win 25 races of any kind', of: d => d.wins, goal: 25 },
  ],
  daily: [
    { id: 'win2', text: 'Win 2 races', of: d => d.wins, goal: 2 },
    { id: 'race3', text: 'Finish 3 races', of: d => d.races, goal: 3 },
    { id: 'cash', text: 'Earn $6,000', of: d => d.cash, goal: 6000 },
  ],
}
