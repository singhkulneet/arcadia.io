// What an Android phone does differently: the back button or back swipe leaves the page, and a web page may turn the screen.
export const android = /Android/.test(navigator.userAgent)
const installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches

/**
 * Makes Back close whatever is open, one step at a time, and only leave Arcadia from the menu.
 * Each press uses up a history entry. Chrome accepts new ones only after a touch, so each touch tops them up.
 * iPhones are left out: with entries to go back to, a thumb sliding in from the edge would trigger it mid-game.
 */
export function handleBack(isOpen, goBack) {
  if (!android) return
  const SPARE = 8
  let left = 0, dropping = false
  const drop = n => { left = 0; dropping = true; history.go(-n) }
  const settle = () => {
    if (dropping) return
    if (isOpen()) while (left < SPARE) history.pushState({ back: ++left }, '')
    else if (left) drop(left)
  }
  window.addEventListener('popstate', e => {
    left = (e.state && e.state.back) || 0
    if (dropping) { dropping = false; return }
    if (isOpen()) goBack()
    setTimeout(() => { if (!isOpen() && left && !dropping) drop(left) })
  })
  for (const type of ['pointerup', 'click', 'keydown']) window.addEventListener(type, () => setTimeout(settle), true)
  if (history.state && history.state.back) drop(history.state.back) // reloaded with something open
}

let filled = false
/** Fills the screen and turns it the way the game is played, even if the phone's own rotation is locked. */
export async function holdScreen(orientation, stillWanted) {
  if (!android || Math.min(screen.width, screen.height) >= 600) return
  try {
    if (!installed && !document.fullscreenElement) { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); filled = true }
    if (orientation !== 'any') await screen.orientation.lock(orientation)
  } catch (e) { /* not allowed here: the "turn your phone" note covers it */ }
  if (!stillWanted()) releaseScreen()
}
export function releaseScreen() {
  if (!android) return
  try { screen.orientation.unlock() } catch (e) { /* was never locked */ }
  if (filled && document.fullscreenElement) document.exitFullscreen().catch(() => {})
  filled = false
}
