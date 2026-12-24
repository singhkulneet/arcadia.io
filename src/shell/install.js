// Steps for putting Arcadia on this device, in the words this browser uses. Shown on the first visit, and from the menu after that.
import { h, openLayer, toast } from './dom.js'
import { audio } from '../core/audio.js'
import { listSaves } from '../core/saves.js'
import { read, write } from '../core/store.js'
import { android } from './android.js'
import { offline } from './offline.js'

const ua = navigator.userAgent
export const canInstall = !offline.installed && !offline.onDisk

// Chrome and its relatives offer installing through this event. The offer is kept until the player asks for it.
let offer = null, done = false, redraw = () => {}
window.addEventListener('beforeinstallprompt', e => { offer = e; redraw() })
window.addEventListener('appinstalled', () => { offer = null; done = true; redraw() })

// Apps like Instagram open links in a small browser of their own, which can't install anything.
const insideApp = /FBAN|FBAV|Instagram|Snapchat|TikTok|musical_ly|Bytedance|\bLine\/|\bGSA\/|; wv\)/.test(ua) || (offline.ios && !/Version\/|CriOS|FxiOS|EdgiOS|OPT\/|OPiOS/.test(ua))
const last = 'Open the new icon once while you’re online, and wait for the plane at the top to turn gold. After that it works with no internet.'

/** [where this is, steps] */
function steps() {
  if (insideApp) return ['You’re inside another app', ['Copy the link below.', `Open ${offline.ios ? 'Safari or Chrome' : 'Chrome'} and paste it into the address bar.`, 'The steps to install show up there.']]
  if (offline.ios) return [`On your ${/iPhone/.test(ua) ? 'iPhone' : 'iPad'}`, [
    /CriOS|FxiOS|EdgiOS|OPT\/|OPiOS/.test(ua) ? 'Tap Share, the square with an arrow pointing up. It’s beside the address or in the browser’s menu.' : 'Tap Share, the square with an arrow pointing up. If you don’t see it, tap the page menu button beside the address first.',
    'Tap “Add to Home Screen”. You may need to scroll down to find it.', 'If you see “Open as Web App”, leave it on. Tap Add.', last]]
  if (android) return ['On your Android phone', offer ? ['Tap Install below and agree.', last] : [
    /Firefox/.test(ua) ? 'Tap the browser’s menu (⋮), then “Install”.' : /SamsungBrowser|EdgA|OPR/.test(ua) ? 'Open the browser’s menu and look for “Install” or “Add to Home screen”. It may be under “Add page to”.' : 'Tap Chrome’s menu (⋮), then “Add to Home screen” or “Install app”.',
    'Choose “Install” if it asks.', last]]
  const mac = /Mac/.test(ua) && /Version\//.test(ua)
  return ['On your computer', offer ? ['Click Install below and agree.', 'Arcadia opens in its own window, and works with no internet.'] : [
    mac ? 'In Safari’s menu bar, choose File, then “Add to Dock”.' : /Firefox/.test(ua) ? 'Nothing to install. Bookmark this page and open it any time.' : 'Click the install icon at the right end of the address bar. If there isn’t one, bookmark this page instead.',
    mac ? last : 'Once the plane at the top turns gold, it works with no internet.']]
}

export function openInstall() {
  openLayer(close => {
    const box = h('section')
    redraw = () => {
      const [where, list] = steps()
      box.replaceChildren(...(done ? [h('p.lead', 'Arcadia is installed'), h('p', 'Open it from its new icon. Your saves are already there.')] : [
        h('p', 'Free to play, with no account and no ads. Install it to get the whole screen and play with no internet.'),
        h('p.lead', where), h('ol', list.map(s => h('li', s)))]),
      h('div.row',
        offer && !insideApp ? h('button.primary', { async onclick() { const o = offer; offer = null; audio.play('click'); o.prompt(); await o.userChoice; redraw() } }, 'Install') : null,
        insideApp ? h('button.primary', { onclick: () => navigator.clipboard.writeText(location.origin + location.pathname).then(() => toast('Link copied'), () => toast(location.host + location.pathname)) }, 'Copy the link') : null,
        h('button' + (offer || insideApp ? '' : '.primary'), { onclick: () => { audio.play('back'); close() } }, done ? 'Close' : 'Play here for now')),
      h('p.dimtext', `Your progress saves on this device by itself.${offline.ios ? ' The icon keeps its own saves, so install before you get far.' : ''} You can find these steps again under “Install” at the bottom of the menu.`))
    }
    redraw()
    return h('div.sheet.small', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Install Arcadia' }, h('h2', 'Install Arcadia'), box)
  }, { className: 'dim' })
}

/** Once, for someone who has never played here. */
export function welcome(gameIds) {
  if (!canInstall || read('welcomed')) return
  write('welcomed', true)
  if (!gameIds.some(g => listSaves(g).some(x => x.save))) openInstall()
}
