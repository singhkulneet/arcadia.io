import { read, write, uid } from './store.js'
import { toStep } from './difficulty.js'

function guessDeviceName() {
  const ua = navigator.userAgent
  if (/iPhone/.test(ua)) return 'iPhone'
  if (/iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad'
  if (/Android/.test(ua)) return 'Android'
  if (/Mac/.test(ua)) return 'Mac'
  if (/Windows/.test(ua)) return 'Windows PC'
  if (/Linux|X11|CrOS/.test(ua)) return 'Linux PC'
  return 'This device'
}

const DEFAULTS = {
  music: 0.6, sfx: 0.8, muted: false,
  quality: 'balanced',
  touchScale: 1, touchOpacity: 0.55, touchSwap: false,
  haptics: true, reducedMotion: null, showFps: false,
  difficulty: {},   // per game id
  lastGame: null, recent: [],
  adopted: {},      // the last save from another device whose difficulty was taken over, per game id
}

export const settings = Object.assign({}, DEFAULTS, read('settings', {}))
const listeners = new Set()

export function setSetting(key, value) {
  settings[key] = value
  write('settings', settings)
  listeners.forEach(f => f(key, value))
}
export const onSetting = f => { listeners.add(f); return () => listeners.delete(f) }

export const reducedMotion = () =>
  settings.reducedMotion == null ? matchMedia('(prefers-reduced-motion: reduce)').matches : settings.reducedMotion

// Kept apart from settings: this identifies the device in saves and never syncs.
export const device = read('device') || { id: uid(), name: guessDeviceName() }
write('device', device)
export function renameDevice(name) {
  device.name = name.trim().slice(0, 24) || guessDeviceName()
  write('device', device)
}

export const difficultyFor = gameId => toStep(settings.difficulty[gameId])
/** A save that arrives from another device brings its difficulty along, once. After that the choice made here counts. */
export function adoptDifficulty(save) {
  if (!save || save.device.id === device.id || settings.adopted[save.game] === save.rev) return
  setSetting('adopted', { ...settings.adopted, [save.game]: save.rev })
  setDifficulty(save.game, save.step || save.difficulty)
}
export const setDifficulty = (gameId, d) => setSetting('difficulty', { ...settings.difficulty, [gameId]: toStep(d) })
