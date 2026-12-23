// Device storage. localStorage is synchronous, so a save made as the app is being closed still lands.
const PREFIX = 'arcadia:'
let mem = null // used only when storage is blocked (some private windows)

function ls() {
  if (mem) return null
  try {
    const s = window.localStorage
    s.setItem(PREFIX + 'probe', '1')
    s.removeItem(PREFIX + 'probe')
    return s
  } catch (e) {
    // A full disk also throws, but then existing keys are readable: keep using real storage.
    try { if (window.localStorage && window.localStorage.length) return window.localStorage } catch (_) {}
    mem = new Map()
    return null
  }
}

export const storageWorks = () => { ls(); return !mem }

export function read(key, fallback = null) {
  const s = ls()
  const raw = s ? s.getItem(PREFIX + key) : mem.get(key)
  if (raw == null) return fallback
  try { return JSON.parse(raw) } catch (e) { return fallback }
}

/** Returns false if the device refused the write (storage full). */
export function write(key, value) {
  const s = ls()
  const raw = JSON.stringify(value)
  if (!s) { mem.set(key, raw); return true }
  try { s.setItem(PREFIX + key, raw); return true } catch (e) { return false }
}

export function remove(key) {
  const s = ls()
  if (s) s.removeItem(PREFIX + key); else mem.delete(key)
}

export const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(36).padStart(2, '0')).join('').slice(0, 14)

export function askForProtectedStorage() {
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {})
}
