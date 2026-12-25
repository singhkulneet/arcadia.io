// The call of the play: one short line naming who did what. No DOM, so tests can read every line.
const of = (list, i) => list[i] || { last: 'the runner' }

/**
 * r: the sim's result. out: what rules.applyPlay made of it. O and D: the rosters of the offense and the defense.
 * n: any whole number, used to vary the wording.
 */
export function callOf(r, out, offPlay, O, D, n = 0, returning = false) {
  const qb = O.off[0].last, yards = Math.abs(out.yards || 0)
  const carrier = r.carrier != null && r.carrier < 11 ? of(O.off, returning ? 1 : r.carrier).last : null
  const tackler = r.tackler != null && r.tackler >= 11 ? of(D.def, r.tackler - 11).last : null
  const target = r.target != null ? of(O.off, r.target).last : null
  const say = (...lines) => lines[n % lines.length]
  if (returning) return r.type === 'td' ? `${carrier} goes the whole way` : tackler ? say(`${carrier} is brought down by ${tackler}`, `${tackler} makes the stop on ${carrier}`) : `${carrier} with the return`
  if (r.intercepted) { const who = r.picker != null ? of(D.def, r.picker - 11).last : 'The defense'; return say(`${who} jumps the throw from ${qb}`, `${who} steps in front of it`, `${qb} never saw ${who}`) }
  if (r.type === 'fumble') return r.lost ? `${carrier || 'The runner'} loses it${tackler ? ` on a hit from ${tackler}` : ''}` : `${carrier || 'The runner'} fumbles but the offense falls on it`
  if (r.sack) return say(`${tackler || 'The rush'} gets home on ${qb}`, `${qb} goes down under ${tackler || 'the rush'}`)
  if (r.type === 'incomplete') {
    if (r.why === 'away') return `${qb} throws it into the seats`
    if (r.why === 'batted' || r.why === 'broken') return tackler ? `${tackler} gets a hand on it` : `Tight coverage on ${target || 'the receiver'}`
    if (r.why === 'dropped') return `${target || 'The receiver'} can't hold on`
    return target ? say(`${qb} misses ${target}`, `Too far for ${target}`) : `${qb} misses`
  }
  const passed = r.air && r.caught
  if (r.type === 'td') return passed ? say(`${qb} to ${carrier}, ${yards} yards`, `${carrier} hauls it in from ${qb}`) : say(`${carrier} runs it in from ${yards} out`, `${carrier} will not be stopped`)
  if (passed) return tackler ? say(`${qb} finds ${carrier}. ${tackler} makes the stop`, `${carrier} on the catch, tackled by ${tackler}`) : `${qb} finds ${carrier}`
  if (r.type === 'out') return `${carrier} steps out of bounds`
  if (!tackler) return `${carrier} goes down`
  return (out.yards || 0) <= 0 ? say(`${tackler} meets ${carrier} at the line`, `${carrier} is stuffed by ${tackler}`) : (out.yards || 0) >= 10 ? say(`${carrier} breaks loose before ${tackler} catches up`, `A big run for ${carrier}`) : say(`${carrier}, brought down by ${tackler}`, `${tackler} wraps up ${carrier}`)
}
