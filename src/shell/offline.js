// Whether this copy will start without internet, in words the player can use.
const onDisk = location.protocol === 'file:'
const ios = /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches

export const offline = { state: 'checking', ios, installed, onDisk }
const listeners = new Set()
export const onOffline = f => { listeners.add(f) }
const set = s => { offline.state = s; listeners.forEach(f => f()) }

/** Downloads a newer version if there is one: 'new' (stored, reload to use it), 'none' or 'failed'. */
export async function fetchUpdate() {
  if (offline.updateReady) return 'new'
  try {
    const reg = await navigator.serviceWorker.getRegistration()
    await reg.update()
    const next = reg.installing || reg.waiting
    if (!next) return offline.updateReady ? 'new' : 'none'
    return await new Promise(done => {
      const look = () => { if (next.state === 'activated') done('new'); else if (next.state === 'redundant') done('failed') }
      next.addEventListener('statechange', look); look()
      setTimeout(() => done('failed'), 60000)
    })
  } catch (e) { return 'failed' }
}

export async function initOffline() {
  if (onDisk) return set('ready')
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return set('unsupported')
  try {
    // The first worker to take over is just the first visit. Another one after it means a newer version finished downloading while this page was open.
    let had = !!navigator.serviceWorker.controller
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { offline.updateReady = true; set(offline.state) } had = true })
    await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
    await navigator.serviceWorker.ready
    if (!(await caches.match('./', { ignoreSearch: true }))) throw new Error('not stored')
    // In an iPhone browser tab the page is stored, but the home screen app keeps its own copy, so it isn't ready yet.
    set(ios && !installed ? 'needs-icon' : 'ready')
  } catch (e) {
    console.warn(e)
    // Offline and running from a stored copy: registering can fail, but it clearly works.
    set(navigator.serviceWorker.controller ? 'ready' : 'failed')
  }
}

export const offlineText = () => ({
  checking: ['Storing the games…', 'Stay online for a moment while the games are stored on this device.'],
  ready: ['Ready for airplane mode', onDisk ? 'This file has everything in it. It never needs the internet.' : 'Everything is stored on this device. You can turn the internet off.'],
  'needs-icon': ['Add to Home Screen to play offline', 'Tap Share, then “Add to Home Screen”. Open the new icon once while you’re still online, and wait for “Ready for airplane mode”. The icon starts with its own saves. To bring your progress over, connect sync in both places, or export a save here and import it there.'],
  unsupported: ['Needs internet to open', 'This browser can’t store the games. Use the games.html file on a computer, or open this page in Chrome.'],
  failed: ['Not stored yet', 'The games could not be stored on this device. Check your connection and reload the page.'],
}[offline.state])
