// What the arcade's records, achievements and daily challenges read from the save.
const c = d => (d && d.career) || {}
const n = key => d => c(d)[key] || 0
const stars = d => Object.values((d && d.stars) || {}).reduce((a, b) => a + (b || 0), 0)
const places = d => (c(d).places || []).length

export default {
  stars: { max: 150, of: stars, text: 'Up to three for each of fifty flights: soft, central landings and quick ring courses' },
  scores: [
    { id: 'landing', label: 'Best landing score', of: n('bestLanding') },
    { id: 'speed', label: 'Fastest, knots', of: n('topSpeed') },
    { id: 'height', label: 'Highest, feet', of: n('topAlt') },
  ],
  stats: [
    { id: 'flights', label: 'Flights', of: n('flights') },
    { id: 'landings', label: 'Landings', of: n('landings') },
    { id: 'km', label: 'Kilometres flown', of: d => Math.round(c(d).km || 0) },
    { id: 'places', label: 'Places visited', of: places },
    { id: 'rings', label: 'Rings flown through', of: n('gates') },
  ],
  goals: [
    { id: 'solo', title: 'First solo', text: 'Land an aeroplane', of: n('landings'), goal: 1 },
    { id: 'butter', title: 'Like butter', text: 'Make 5 smooth landings on a runway', of: n('smooth'), goal: 5 },
    { id: 'ninety', title: 'Centre line', text: 'Score 90 on a landing', of: n('bestLanding'), goal: 90 },
    { id: 'fifty', title: 'Old hand', text: 'Land 50 times', of: n('landings'), goal: 50 },
    { id: 'night', title: 'Night rating', text: 'Land on a runway at night', of: n('night'), goal: 1 },
    { id: 'lukla', title: 'The shelf', text: 'Land at Lukla', of: n('lukla'), goal: 1 },
    { id: 'six', title: 'Well travelled', text: 'Visit 6 places', of: places, goal: 6 },
    { id: 'twelve', title: 'The whole atlas', text: 'Visit all 12 places', of: places, goal: 12 },
    { id: 'chief', title: 'Chief pilot', text: 'Finish all ten jobs for Atlas Air Service', of: n('jobs'), goal: 10 },
    { id: 'tour', title: 'Round the world', text: 'Finish all 12 legs of the tour', of: n('tours'), goal: 12 },
    { id: 'stars30', title: 'Thirty stars', text: 'Earn 30 stars', of: stars, goal: 30 },
    { id: 'stars80', title: 'Eighty stars', text: 'Earn 80 stars', of: stars, goal: 80 },
    { id: 'far', title: 'Long haul', text: 'Fly 20,000 km', of: d => Math.round(c(d).km || 0), goal: 20000 },
  ],
  daily: [
    { id: 'land2', text: 'Land twice', of: n('landings'), goal: 2 },
    { id: 'rings', text: 'Fly through 8 rings', of: n('gates'), goal: 8 },
    { id: 'km', text: 'Fly 150 km', of: d => Math.round(c(d).km || 0), goal: 150 },
    { id: 'soft', text: 'Make a smooth landing', of: n('smooth'), goal: 1 },
  ],
}
