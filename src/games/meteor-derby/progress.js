// What the arcade's records, achievements and daily challenges read from the save.
const c = d => (d && d.career) || {}
const n = key => d => c(d)[key] || 0
const ladder = d => (d && Array.isArray(d.ladder) ? d.ladder : [])
const drills = d => Object.values((d && d.drills) || {}).reduce((sum, made) => sum + (made >= 7 ? 3 : made >= 5 ? 2 : made >= 3 ? 1 : 0), 0)

export default {
  stars: { max: 36, of: d => ladder(d).reduce((a, b) => a + (b || 0), 0), text: 'Up to three for each club on the ladder: win, win by two, and win on Hard or without letting one in' },
  scores: [
    { id: 'best-margin', label: 'Biggest win', of: n('bestMargin') },
    { id: 'best-goals', label: 'Most goals in a match', of: n('bestGoals') },
    { id: 'fastest', label: 'Hardest shot scored, km/h', of: n('fastest') },
    { id: 'streak', label: 'Longest winning run', of: n('bestStreak') },
  ],
  stats: [
    { id: 'games', label: 'Matches played', of: n('games') },
    { id: 'wins', label: 'Matches won', of: n('wins') },
    { id: 'goals', label: 'Goals scored', of: n('goals') },
    { id: 'assists', label: 'Assists', of: n('assists') },
    { id: 'saves', label: 'Saves', of: n('saves') },
    { id: 'flips', label: 'Flips', of: n('flips') },
    { id: 'clubs', label: 'Ladder clubs beaten', of: d => ladder(d).filter(x => x > 0).length },
    { id: 'drill-stars', label: 'Training stars', of: drills },
    { id: 'wrecks', label: 'Rivals wrecked', of: n('wrecks') },
    { id: 'cups', label: 'Meteor Cups won', of: n('cupWins') },
  ],
  goals: [
    { id: 'first-goal', title: 'Off the mark', text: 'Score a goal', of: n('goals'), goal: 1 },
    { id: 'first-win', title: 'Three points', text: 'Win a match', of: n('wins'), goal: 1 },
    { id: 'fifty', title: 'Fifty up', text: 'Score 50 goals', of: n('goals'), goal: 50 },
    { id: 'keeper', title: 'Safe hands', text: 'Make 20 saves', of: n('saves'), goal: 20 },
    { id: 'provider', title: 'Two to make one', text: 'Set up 10 goals for teammates', of: n('assists'), goal: 10 },
    { id: 'air', title: 'Out of the sky', text: 'Score 5 goals with a hit in the air', of: n('airGoals'), goal: 5 },
    { id: 'flip', title: 'Heels over head', text: 'Score 10 goals with a flip', of: n('flipGoals'), goal: 10 },
    { id: 'rocket', title: 'Too fast to see', text: 'Score with a shot of 150 km/h or more', of: n('fastest'), goal: 150 },
    { id: 'clean', title: 'Nothing past', text: 'Win 5 matches without letting one in', of: n('cleanSheets'), goal: 5 },
    { id: 'extra', title: 'Next goal wins', text: 'Win a match in extra time', of: n('overtimeWins'), goal: 1 },
    { id: 'run', title: 'On a tear', text: 'Win 5 matches in a row', of: n('bestStreak'), goal: 5 },
    { id: 'half', title: 'Halfway up', text: 'Beat 6 clubs on the ladder', of: d => ladder(d).filter(x => x > 0).length, goal: 6 },
    { id: 'champ', title: 'Top of the ladder', text: 'Beat The Long Dark', of: n('titles'), goal: 1 },
    { id: 'hard', title: 'The hard way', text: 'Win 5 matches on Hard or above', of: n('hardWins'), goal: 5 },
    { id: 'cup', title: 'Silverware', text: 'Win the Meteor Cup', of: n('cupWins'), goal: 1 },
    { id: 'wrecker', title: 'Coming through', text: 'Wreck 10 rivals by hitting them flat out', of: n('wrecks'), goal: 10 },
    { id: 'drills', title: 'Homework done', text: 'Earn 6 stars in training', of: drills, goal: 6 },
  ],
  daily: [
    { id: 'd-win', text: 'Win a car soccer match', of: n('wins'), goal: 1 },
    { id: 'd-goals', text: 'Score 5 goals', of: n('goals'), goal: 5 },
    { id: 'd-saves', text: 'Make 3 saves', of: n('saves'), goal: 3 },
    { id: 'd-flips', text: 'Land 15 flips', of: n('flips'), goal: 15 },
  ],
}
