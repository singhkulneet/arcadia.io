// The damage, scaling, meter and box rules of a fight, kept free of any one game's states so Ruckus Isles can reuse them.
// Units: metres, seconds, frames at 60 a second. Boxes are { x0, x1, y0, y1 } in world space.

export const METER_MAX = 100

/** A move box [forward0, forward1, y0, y1] placed on a fighter at x, y facing +1 or -1. */
export function placeBox([f0, f1, y0, y1], x, y, face) {
  return { x0: x + Math.min(f0 * face, f1 * face), x1: x + Math.max(f0 * face, f1 * face), y0: y + y0, y1: y + y1 }
}

export const overlaps = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0

export const contactPoint = (a, b) => ({ x: (Math.max(a.x0, b.x0) + Math.min(a.x1, b.x1)) / 2, y: (Math.max(a.y0, b.y0) + Math.min(a.y1, b.y1)) / 2 })

/** Each further hit of one combo does less, so long combos stay fair. */
export const comboScale = hits => Math.max(0.35, 1 - 0.1 * Math.max(0, hits - 1))

/** Can a guard stop this attack? h is 'mid', 'low' or 'over'. anything = the forgiving guard that stops all heights. */
export function guardStops(h, crouching, anything) {
  if (anything) return true
  if (h === 'low') return crouching
  if (h === 'over') return !crouching
  return true
}

/**
 * Damage and meter for one contact. Mutates attacker.meter and defender.hp / meter.
 * attack: { dmg, chip }. opts: { blocked, hits, dealt, taken } where dealt and taken are multipliers.
 */
export function applyDamage(attacker, defender, attack, { blocked = false, hits = 1, dealt = 1, taken = 1, noMeter = false } = {}) {
  let dmg
  if (blocked) dmg = Math.min(Math.round(attack.dmg * (attack.chip || 0)), Math.max(0, defender.hp - 1)) // guarding never knocks out
  else dmg = Math.round(attack.dmg * comboScale(hits) * dealt * taken)
  defender.hp = Math.max(0, defender.hp - dmg)
  if (!noMeter) attacker.meter = Math.min(METER_MAX, attacker.meter + (blocked ? attack.dmg * 0.03 : attack.dmg * 0.09))
  defender.meter = Math.min(METER_MAX, defender.meter + (blocked ? attack.dmg * 0.04 : dmg * 0.08))
  return dmg
}
