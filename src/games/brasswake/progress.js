// What the arcade's records, achievements and daily challenges read from the save.
const s = key => d => (d && d.stats && d.stats[key]) || 0
const stars = d => Object.values((d && d.stars) || {}).reduce((a, b) => a + (b || 0), 0)
const level = d => { let xp = (d && d.xp) || 0, l = 1;  if (!xp) return 0; while (l < 50 && xp >= 500 + l * 250) { xp -= 500 + l * 250; l++ } return l }

export default {
  stars: { max: 36, of: stars, text: 'Three for each map in Deathmatch and in Capture the Flag (win on Fun, Hard and Brutal), and three in Deadwake (reach wave 5, 10 and 15)' },
  scores: [
    { id: 'wave', label: 'Deadwake: best wave', of: s('bestWave') },
    { id: 'best-kills', label: 'Most kills in a match', of: s('bestKills') },
    { id: 'streak', label: 'Longest run without falling', of: s('bestStreak') },
    { id: 'longest', label: 'Longest kill, metres', of: s('longest') },
    { id: 'rank', label: 'Rank', of: level },
  ],
  stats: [
    { id: 'games', label: 'Matches played', of: s('games') },
    { id: 'wins', label: 'Matches won', of: s('wins') },
    { id: 'kills', label: 'Kills', of: s('kills') },
    { id: 'heads', label: 'Head shots', of: s('heads') },
    { id: 'caps', label: 'Flags captured', of: s('caps') },
    { id: 'zkills', label: 'Dead put down', of: s('zkills') },
    { id: 'missions', label: 'Campaign missions finished', of: s('missions') },
  ],
  goals: [
    { id: 'first', title: 'First blood', text: 'Get a kill', of: s('kills'), goal: 1 },
    { id: 'win', title: 'Mission complete', text: 'Win a match', of: s('wins'), goal: 1 },
    { id: 'hundred', title: 'Centurion', text: 'Get 100 kills', of: s('kills'), goal: 100 },
    { id: 'heads', title: 'Top shelf', text: 'Land 50 head shots', of: s('heads'), goal: 50 },
    { id: 'knife', title: 'Close work', text: 'Get 10 knife kills', of: s('knife'), goal: 10 },
    { id: 'nade', title: 'Fire in the hole', text: 'Get 10 kills with explosives', of: s('nade'), goal: 10 },
    { id: 'streak', title: 'Untouchable', text: 'Get 8 kills in a row without falling', of: s('bestStreak'), goal: 8 },
    { id: 'far', title: 'Long reach', text: 'Get a kill from 50 metres', of: s('longest'), goal: 50 },
    { id: 'cap', title: 'Flag runner', text: 'Capture 5 flags', of: s('caps'), goal: 5 },
    { id: 'ctf', title: 'Home and dry', text: 'Win 3 Capture the Flag matches', of: s('ctfWins'), goal: 3 },
    { id: 'wave5', title: 'Still standing', text: 'Reach wave 5 in Deadwake', of: s('bestWave'), goal: 5 },
    { id: 'wave10', title: 'Night shift', text: 'Reach wave 10 in Deadwake', of: s('bestWave'), goal: 10 },
    { id: 'wave15', title: 'Dawn patrol', text: 'Reach wave 15 in Deadwake', of: s('bestWave'), goal: 15 },
    { id: 'dead500', title: 'Groundskeeper', text: 'Put down 500 of the dead', of: s('zkills'), goal: 500 },
    { id: 'hard', title: 'No hand-holding', text: 'Win 5 matches on Hard or above', of: s('hardWins'), goal: 5 },
    { id: 'rank5', title: 'Seasoned', text: 'Reach rank 5', of: level, goal: 5 },
    { id: 'rank10', title: 'Prototype clearance', text: 'Reach rank 10 and unlock the Arc Lance', of: level, goal: 10 },
    { id: 'story1', title: 'On the payroll', text: 'Finish the first campaign mission', of: s('missions'), goal: 1 },
    { id: 'story5', title: 'Cold trail', text: 'Finish five campaign missions', of: s('missions'), goal: 5 },
    { id: 'story10', title: 'The Brasswake affair', text: 'Finish the campaign', of: s('missions'), goal: 10 },
    { id: 'strike', title: 'Fire mission', text: 'Call in a mortar strike with five kills in a row', of: s('strikes'), goal: 1 },
    { id: 'online', title: 'Brought a friend', text: 'Finish a match online', of: s('onlineGames'), goal: 1 },
  ],
  daily: [
    { id: 'd-win', text: 'Win a Brasswake match', of: s('wins'), goal: 1 },
    { id: 'd-kills', text: 'Get 25 kills', of: s('kills'), goal: 25 },
    { id: 'd-heads', text: 'Land 8 head shots', of: s('heads'), goal: 8 },
    { id: 'd-dead', text: 'Put down 60 of the dead', of: s('zkills'), goal: 60 },
    { id: 'd-waves', text: 'Clear 6 Deadwake waves', of: s('waves'), goal: 6 },
  ],
}
