import { read, write, uid } from './store.js'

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
  lastGame: null,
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

export const DIFFICULTIES = {
  fun: { id: 'fun', level: 0, assist: 1, reward: 1, label: 'Fun', note: 'Forgiving, with light assists.' },
  hard: { id: 'hard', level: 1, assist: 0.4, reward: 1.5, label: 'Hard', note: 'Smarter opponents, better rewards.' },
  brutal: { id: 'brutal', level: 2, assist: 0, reward: 2.25, label: 'Brutal', note: 'No assists. Mistakes get punished.' },
}
export const difficultyFor = gameId => DIFFICULTIES[settings.difficulty[gameId]] || DIFFICULTIES.fun
export const setDifficulty = (gameId, id) => setSetting('difficulty', { ...settings.difficulty, [gameId]: id })
