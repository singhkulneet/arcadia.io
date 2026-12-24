import { read, write } from './store.js'
import { device } from './settings.js'

/*
 * What belongs to the player and not to one save: achievements, best scores, favorites, finished daily challenges, time played.
 * Every part merges without a question, so two devices that both played offline simply add up:
 *   ach  { 'game/goal': time }         earliest wins
 *   best { 'game/score': number }      highest wins
 *   fav  { game: [0|1, time] }         latest wins
 *   done { '2026-12-24': ['game/challenge'] }   all are kept
 *   dev  { device: { game: seconds } }  each device counts its own time, which only grows
 */
const EMPTY = () => ({ v: 1, ach: {}, best: {}, fav: {}, done: {}, dev: {} })
const listeners = new Set()
export const onProfile = f => { listeners.add(f) }

const num = x => typeof x === 'number' && Number.isFinite(x) ? x : null
const name = k => typeof k === 'string' && /^[\w./ -]{1,60}$/.test(k) && k !== '__proto__'
const pick = (o, f) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k]) => name(k)).slice(0, 4000).map(([k, v]) => [k, f(v)]).filter(([, v]) => v != null))
/** Rebuilds a profile from anywhere, keeping only what has the right shape. */
export const cleanProfile = p => ({
  v: 1, ach: pick(p && p.ach, num), best: pick(p && p.best, num),
  fav: pick(p && p.fav, v => Array.isArray(v) && num(v[1]) != null ? [v[0] ? 1 : 0, v[1]] : null),
  done: pick(p && p.done, v => Array.isArray(v) ? [...new Set(v.filter(name))].slice(0, 9) : null),
  dev: pick(p && p.dev, v => pick(v, num)),
})

export const profile = Object.assign(EMPTY(), cleanProfile(read('profile')))

const join = (a, b, f) => { const out = { ...a }; for (const k in b) out[k] = k in out ? f(out[k], b[k]) : b[k]; return out }
export const mergeProfiles = (a, b) => ({
  v: 1, ach: join(a.ach, b.ach, Math.min), best: join(a.best, b.best, Math.max),
  fav: join(a.fav, b.fav, (x, y) => (y[1] > x[1] ? y : x)),
  done: join(a.done, b.done, (x, y) => [...new Set([...x, ...y])].sort()),
  dev: join(a.dev, b.dev, (x, y) => join(x, y, Math.max)),
})
/** The same text for the same content, whatever order it was collected in. */
export const profileText = p => JSON.stringify(p, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)

function changed() { write('profile', profile); listeners.forEach(f => f()) }
export function absorbProfile(other) {
  const next = mergeProfiles(profile, cleanProfile(other))
  if (profileText(next) === profileText(profile)) return
  Object.assign(profile, next); changed()
}

// ---- favorites and time
export const isFavorite = id => !!(profile.fav[id] && profile.fav[id][0])
export function setFavorite(id, on) { profile.fav[id] = [on ? 1 : 0, Date.now()]; changed() }
export const secondsIn = id => Object.values(profile.dev).reduce((n, d) => n + (d[id] || 0), 0)
export function addSeconds(id, s) {
  if (!(s > 0)) return
  const mine = profile.dev[device.id] || (profile.dev[device.id] = {})
  mine[id] = Math.round((mine[id] || 0) + s); changed()
}

// ---- what a save says about scores and goals. A game's progress.js describes both.
const value = (f, data) => { try { return num(+f(data)) || 0 } catch (e) { return 0 } } // an odd save must not stop the menu
export const starsIn = (g, data) => g.progress && g.progress.stars ? Math.min(g.progress.stars.max, value(g.progress.stars.of, data)) : 0
export const bestOf = (g, id) => profile.best[`${g.id}/${id}`] || 0
export const hasGoal = (g, id) => !!profile.ach[`${g.id}/${id}`]
export const goalValue = (goal, data) => value(goal.of, data)

/** Updates bests and achievements from a save, and returns the achievements it earned. */
export function readSave(g, data) {
  const p = g.progress
  if (!p || !data) return []
  let dirty = false
  const raise = (id, v) => { const k = `${g.id}/${id}`; if (v > (profile.best[k] || 0)) { profile.best[k] = v; dirty = true } }
  if (p.stars) raise('stars', starsIn(g, data))
  for (const s of [...(p.scores || []), ...(p.stats || [])]) raise(s.id, value(s.of, data))
  const earned = (p.goals || []).filter(a => {
    const v = value(a.of, data)
    raise('goal.' + a.id, Math.min(v, a.goal))
    return v >= a.goal && !hasGoal(g, a.id)
  })
  for (const a of earned) { profile.ach[`${g.id}/${a.id}`] = Date.now(); dirty = true }
  if (dirty) changed()
  return earned
}

// ---- daily challenges: the same three all day, chosen from the date, so they need no internet
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
function random(text) { // a small seeded generator
  let a = 2166136261
  for (const c of text) a = Math.imul(a ^ c.charCodeAt(0), 16777619)
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
let day = null
/** Today's challenges: [{ game, id, text, goal, have, done }]. */
export function today(catalog) {
  const date = dayKey()
  if (!day || day.date !== date) {
    day = read('today')
    if (!day || day.date !== date || !Array.isArray(day.picks)) {
      const r = random(date), draw = list => list.splice(Math.floor(r() * list.length), 1)[0]
      const games = catalog.filter(g => g.ready && g.progress && g.progress.daily && g.progress.daily.length)
      const main = games.filter(g => g.main), more = games.filter(g => !g.main)
      const chosen = [draw(main), draw(more), draw(main.length ? main : more)].filter(Boolean)
      day = { date, picks: chosen.map(g => `${g.id}/${g.progress.daily[Math.floor(r() * g.progress.daily.length)].id}`), have: {} }
      write('today', day)
    }
  }
  return day.picks.map(key => {
    const [gid, id] = key.split('/'), game = catalog.find(g => g.id === gid), c = game && game.progress.daily.find(x => x.id === id)
    return c && { key, game, ...c, have: Math.min(c.goal, day.have[key] || 0), done: (profile.done[date] || []).includes(key) }
  }).filter(Boolean)
}

/** Follows one session: `from` is the save it began with. Returns a function to call with each new save, giving the challenges it finished. */
export function followDaily(catalog, g, from) {
  const last = {}
  for (const c of (g.progress && g.progress.daily) || []) last[c.id] = value(c.of, from)
  return data => today(catalog).filter(c => {
    if (c.game !== g) return false
    const v = value(c.of, data), before = last[c.id]
    last[c.id] = v
    if (c.done || v === before) return false
    day.have[c.key] = c.best ? Math.max(day.have[c.key] || 0, v) : (day.have[c.key] || 0) + Math.max(0, v - before)
    write('today', day)
    if (day.have[c.key] < c.goal) return false
    profile.done[day.date] = [...(profile.done[day.date] || []), c.key].sort(); changed()
    return true
  })
}
/** Days in a row with a challenge finished, up to today or yesterday. */
export function streak() {
  const d = new Date()
  let n = 0
  if (!(profile.done[dayKey(d)] || []).length) d.setDate(d.getDate() - 1)
  while ((profile.done[dayKey(d)] || []).length) { n++; d.setDate(d.getDate() - 1) }
  return n
}
export const challengesDone = () => Object.values(profile.done).reduce((n, l) => n + l.length, 0)
