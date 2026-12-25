// Stars, scores, achievements and daily challenges, all read from the save. See "Progress" in INTERFACES.md.
const size = a => (a || []).length, st = d => d.stats || {}
export default {
  stars: { max: 31, of: d => d.story + size(d.turf) + size(d.races), text: '1 star for each of the 24 jobs, 4 corners and 3 races.' },
  scores: [{ id: 'money', label: 'Most money held', money: true, of: d => d.money }],
  stats: [{ id: 'jobs', label: 'Jobs done', of: d => d.story }, { id: 'fares', label: 'Taxi fares', of: d => d.taxi }, { id: 'conches', label: 'Conches found', of: d => size(d.conches) }, { id: 'wrecks', label: 'Cars wrecked', of: d => st(d).wrecks }, { id: 'deaths', label: 'Hospital visits', of: d => st(d).deaths }],
  goals: [
    { id: 'first', title: 'Back in town', text: 'Finish the first job', of: d => d.story, goal: 1 },
    { id: 'seven', title: 'Making a name', text: 'Finish 12 jobs', of: d => d.story, goal: 12 },
    { id: 'story', title: 'High water mark', text: 'Finish all 24 jobs', of: d => d.story, goal: 24 },
    { id: 'taxi', title: 'Meter running', text: 'Drive 10 taxi fares', of: d => d.taxi, goal: 10 },
    { id: 'conches', title: 'Beachcomber', text: 'Find all 20 conches', of: d => size(d.conches), goal: 20 },
    { id: 'turf', title: 'Four corners', text: 'Take all 4 corners', of: d => size(d.turf), goal: 4 },
    { id: 'races', title: 'Street legal, mostly', text: 'Win all 3 races', of: d => size(d.races), goal: 3 },
    { id: 'export', title: 'Chop shop regular', text: 'Sell Pim one of each of his 8 vehicles', of: d => size(d.exports), goal: 8 },
    { id: 'owner', title: 'Pillar of the community', text: 'Buy all 3 businesses', of: d => size(d.props), goal: 3 },
  ],
  daily: [{ id: 'taxi', text: 'Drive 3 taxi fares', of: d => d.taxi, goal: 3 }, { id: 'money', text: 'Earn $1,500', of: d => d.money, goal: 1500 }],
}
