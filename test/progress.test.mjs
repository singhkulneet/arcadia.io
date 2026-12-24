// Difficulty steps, the player profile, daily challenges, and every game's progress.js.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
const store = new Map()
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k), key: i => [...store.keys()][i], get length() { return store.size } }
globalThis.window ||= globalThis
globalThis.matchMedia ||= () => ({ matches: false })
const { Difficulty, toStep } = await import('../src/core/difficulty.js')
const P = await import('../src/core/profile.js')

test('difficulty: three tuned rows give nine steps, and what was read stays up to date', () => {
  const rows = [{ speed: 1.1, lives: 5, warn: true, at: [0, 2] }, { speed: 2.1, lives: 3, warn: true, at: [4, 4] }, { speed: 4.1, lives: 1, warn: false, at: [8, 8] }]
  const d = new Difficulty('hard'), live = d.mix(rows); let told = 0
  d.onChange(() => told++)
  assert.deepEqual([d.step, d.level, live.speed, live.lives], [5, 1, 2.1, 3])
  d.set(3); assert.deepEqual([d.level, live.speed, live.lives, live.warn, live.at], [0, 1.6, 4, true, [2, 3]])
  d.set(9); assert.deepEqual([d.level, live.speed, live.warn, told], [2, 4.1, false, 2])
  assert.deepEqual(['fun', 'hard', 'brutal', 'odd', undefined, 99].map(toStep), [1, 5, 9, 1, 1, 9])
})

test('profiles from two devices add up, in either order', () => {
  const a = P.cleanProfile({ ach: { 'g/a': 5 }, best: { 'g/s': 9 }, fav: { g: [1, 10] }, done: { '2026-01-01': ['g/x'] }, dev: { one: { g: 60 } } })
  const b = P.cleanProfile({ ach: { 'g/a': 3, 'g/b': 7 }, best: { 'g/s': 4 }, fav: { g: [0, 20] }, done: { '2026-01-01': ['g/y'] }, dev: { two: { g: 30 } } })
  const m = P.mergeProfiles(a, b)
  assert.equal(P.profileText(m), P.profileText(P.mergeProfiles(b, a)))
  assert.deepEqual([m.ach['g/a'], m.ach['g/b'], m.best['g/s'], m.fav.g[0], m.done['2026-01-01'].length, Object.keys(m.dev).length], [3, 7, 9, 0, 2, 2])
  assert.deepEqual(P.cleanProfile({ ach: { '<img>': 1, ok: 'x' }, fav: 3 }), P.cleanProfile({}))
})

const infos = []
for (const d of await readdir('src/games')) if (d !== 'sandbox' && existsSync(`src/games/${d}/info.js`)) infos.push((await import(`../src/games/${d}/info.js`)).default)

test('every game describes its progress, and copes with an empty or old save', () => {
  for (const g of infos.filter(g => g.ready)) {
    const p = g.progress; assert.ok(p && p.goals.length, g.id)
    const all = [...(p.stars ? [p.stars] : []), ...(p.scores || []), ...(p.stats || []), ...p.goals, ...(p.daily || [])]
    for (const x of all) { assert.equal(typeof x.of, 'function', g.id); assert.ok(!(Number(x.of({})) > 0), `${g.id}: ${x.label || x.text} is above zero in an empty save`) }
    for (const list of [p.goals, p.daily || [], [...(p.scores || []), ...(p.stats || [])]]) assert.equal(new Set(list.map(x => x.id)).size, list.length, g.id)
    for (const x of [...p.goals, ...(p.daily || [])]) assert.ok(x.goal > 0 && x.text, g.id)
  }
})

test('the totals in progress.js match the games', async () => {
  const max = id => infos.find(g => g.id === id).progress.stars.max
  const load = f => import(`../src/games/${f}`)
  const neon = await load('neon-apex/data.js'), ink = await load('ink-riot/data.js'), lantern = await load('lantern-quarrel/data.js'), ember = await load('emberwatch/data.js'), story = await load('lantern-quarrel/story.js')
  assert.equal(max('neon-apex'), neon.EVENTS.length * 3); assert.equal(max('ink-riot'), ink.TOUR.length * 3)
  assert.equal(max('lantern-quarrel'), (lantern.ARENAS.length + story.STAGES.length) * 3); assert.equal(max('emberwatch'), ember.MAPS.length * 9)
})

test('daily challenges: three a day, counted from what is played, done once', () => {
  const list = P.today(infos); assert.equal(list.length, 3)
  assert.deepEqual(P.today(infos).map(c => c.key), list.map(c => c.key))
})

test('a challenge counts what happens in play, and is announced once', async () => {
  const F = await import('../src/core/profile.js?fresh')
  const toy = { id: 'toy', ready: true, main: true, progress: { goals: [], daily: [{ id: 'n', text: 'n', of: d => d.n, goal: 3 }] } }
  assert.equal(F.today([toy]).length, 0, 'the picks stored for today stay')
  store.delete('arcadia:today'); for (const k of [...store.keys()]) if (/today/.test(k)) store.delete(k)
  const G = await import('../src/core/profile.js?again')
  assert.equal(G.today([toy]).length, 1)
  const follow = G.followDaily([toy], toy, { n: 10 })
  assert.equal(follow({ n: 12 }).length, 0); assert.equal(G.today([toy])[0].have, 2)
  assert.equal(follow({ n: 0 }).length, 0, 'a new game starts over')
  assert.equal(follow({ n: 1 }).length, 1); assert.equal(follow({ n: 9 }).length, 0)
  assert.equal(G.today([toy])[0].done, true); assert.equal(G.streak(), 1)
})
