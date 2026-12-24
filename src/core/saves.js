import { read, write, remove, uid } from './store.js'
import { device } from './settings.js'
import { toStep } from './difficulty.js'

/*
 * One record per game and slot, stored under save:<game>/<slot>:
 *   { v, game, slot, rev, ancestors, savedAt, device, difficulty, step, name, summary, playSeconds, saveVersion, data }
 * Deleting leaves a { deleted: true } record, so the deletion reaches other devices instead of the save coming back.
 *
 * `rev` changes on every write. `ancestors` lists revs this record was built on that another device may have seen,
 * which is how sync tells "newer version of the same save" from "both devices played".
 *
 * base:<game>/<slot> = { rev, sha } is what the server held the last time this device agreed with it.
 */
export const SLOTS = ['auto', '1', '2', '3']
export const FORMAT = 1
const key = (g, s) => `save:${g}/${s}`
const baseKey = (g, s) => `base:${g}/${s}`
const listeners = new Set()
export const onSaved = f => { listeners.add(f); return () => listeners.delete(f) }

export const getRaw = (g, s) => read(key(g, s))
export const getSave = (g, s) => { const r = getRaw(g, s); return r && !r.deleted ? r : null }
export const getBase = (g, s) => read(baseKey(g, s))
export const setBase = (g, s, base) => base ? write(baseKey(g, s), base) : remove(baseKey(g, s))
export const listSaves = g => SLOTS.map(s => ({ slot: s, save: getSave(g, s) }))
export const isDirty = (g, s) => { const r = getRaw(g, s), b = getBase(g, s); return !!r && (!b || b.rev !== r.rev) }

export class StorageFull extends Error { constructor() { super('This device refused the save: its browser storage is full.') } }

/** Store a record exactly as given (used by sync). */
export function putRaw(rec) {
  if (!write(key(rec.game, rec.slot), rec)) throw new StorageFull()
}

function put(game, slot, fields) {
  const prev = getRaw(game, slot), base = getBase(game, slot)
  let ancestors = prev ? prev.ancestors || [] : []
  if (prev && base && base.rev === prev.rev) ancestors = [...ancestors, prev.rev].slice(-50)
  const rec = { v: FORMAT, game, slot, rev: uid(), ancestors, savedAt: Date.now(), device: { ...device }, ...fields }
  putRaw(rec)
  listeners.forEach(f => f(rec))
  return rec
}

const content = r => ({
  difficulty: r.difficulty, step: r.step || toStep(r.difficulty), name: r.name || '', summary: r.summary || '',
  playSeconds: r.playSeconds || 0, saveVersion: r.saveVersion || 1, data: r.data,
})

export const writeSave = (game, slot, fields) => put(game, slot, content(fields))
export const deleteSave = (game, slot) => put(game, slot, { deleted: true })
export function renameSave(game, slot, name) {
  const r = getSave(game, slot)
  // Keep the time it was played: renaming isn't progress.
  return r && put(game, slot, { ...content(r), name: name.trim().slice(0, 30), savedAt: r.savedAt, device: r.device })
}
export const copySave = (rec, slot, name = rec.name) => put(rec.game, slot, { ...content(rec), name, savedAt: rec.savedAt, device: rec.device })

export const sameData = (a, b) => !!a && !!b && JSON.stringify(a.data) === JSON.stringify(b.data)
/** True if the autosave holds progress that no named slot has. */
export function autosaveIsOnlyCopy(game) {
  const auto = getSave(game, 'auto')
  return !!auto && !['1', '2', '3'].some(s => sameData(auto, getSave(game, s)))
}
export const latestSave = game => listSaves(game).map(x => x.save).filter(Boolean).sort((a, b) => b.savedAt - a.savedAt)[0] || null
export const emptySlot = game => ['1', '2', '3'].find(s => !getSave(game, s)) || null

const isText = (x, max) => typeof x === 'string' && x.length <= max
// A save can come from a file someone else made, so no text in it may hold markup, in values or in names of fields.
const plain = s => s.replace(/[<>]/g, '')
function clean(v, depth = 0) {
  if (typeof v === 'string') return plain(v)
  if (!v || typeof v !== 'object') return v
  if (depth > 40) throw new Error('That save is damaged.')
  if (Array.isArray(v)) return v.map(x => clean(x, depth + 1))
  return Object.fromEntries(Object.entries(v).filter(([k]) => k !== '__proto__').map(([k, x]) => [plain(k), clean(x, depth + 1)]))
}
/** Checks a record from a file or the network. Returns a clean copy or throws with a readable reason. */
export function validate(r, games) {
  r = clean(r)
  if (!r || typeof r !== 'object' || r.v == null) throw new Error("That file isn't an Arcadia save.")
  if (r.v > FORMAT) throw new Error('That save is from a newer version. Update the games on this device first.')
  if (!games.includes(r.game)) throw new Error("That save is for a game this version doesn't have.")
  if (!SLOTS.includes(r.slot) || !isText(r.rev, 40) || !Number.isFinite(r.savedAt)) throw new Error('That save is damaged.')
  const out = {
    v: FORMAT, game: r.game, slot: r.slot, rev: r.rev, savedAt: r.savedAt,
    ancestors: Array.isArray(r.ancestors) ? r.ancestors.filter(x => isText(x, 40)).slice(-50) : [],
    device: { id: String((r.device && r.device.id) || '').slice(0, 40), name: String((r.device && r.device.name) || 'another device').slice(0, 24) },
  }
  if (r.deleted) return { ...out, deleted: true }
  if (!r.data || typeof r.data !== 'object') throw new Error('That save is damaged.')
  return {
    ...out, difficulty: ['fun', 'hard', 'brutal'].includes(r.difficulty) ? r.difficulty : 'fun', step: toStep(r.step || r.difficulty),
    name: String(r.name || '').slice(0, 30), summary: String(r.summary || '').slice(0, 80),
    playSeconds: Math.max(0, +r.playSeconds || 0), saveVersion: Math.max(1, r.saveVersion | 0), data: r.data,
  }
}

// ---- conflicts waiting for a decision, kept across restarts: { "<game>/<slot>": { theirs, sha } }
export const conflicts = () => read('conflicts', {})
export function setConflict(game, slot, c) {
  const all = conflicts()
  if (c) all[`${game}/${slot}`] = c; else delete all[`${game}/${slot}`]
  write('conflicts', all)
}

/** choice: 'mine' | 'theirs' | 'both' ('both' keeps the other device's save in `intoSlot`). */
export function resolveConflict(game, slot, choice, intoSlot) {
  const c = conflicts()[`${game}/${slot}`]
  if (!c) return
  const { theirs, sha } = c
  if (choice === 'both') copySave(theirs, intoSlot, theirs.name || `From ${theirs.device.name}`)
  if (choice === 'theirs') {
    putRaw(theirs)
    setBase(game, slot, { rev: theirs.rev, sha })
  } else {
    // Ours continues from both, so other devices accept it as newer.
    const mine = getRaw(game, slot)
    const ancestors = [...new Set([...(mine.ancestors || []), ...(theirs.ancestors || []), theirs.rev, mine.rev])].slice(-50)
    putRaw({ ...mine, ancestors, rev: uid() })
    setBase(game, slot, { rev: theirs.rev, sha })
  }
  setConflict(game, slot, null)
  listeners.forEach(f => f(getRaw(game, slot)))
}
