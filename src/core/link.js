// Two devices joined directly over the internet, with no server of ours: the players trade two short codes by hand.
// The host makes an invite code and sends it as a link. The friend's page answers with a reply code, sent back the same way.
// After that the two browsers talk to each other only (WebRTC data channels). Nothing but what a game sends crosses it.
//
// The only outside service is a public address lookup (STUN) at the moment of connecting, which tells each device
// what its internet address looks like from outside. No game data goes there, and same-Wi-Fi play works without it.
import { read, write, remove } from './store.js'

export const SITE = 'https://singhkulneet.github.io/arcadia.io/'
const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]
const GATHER_MS = 2500 // how long to wait for the address lookup before making the code with what we have
const VERSION = '1'

const b64 = { to: s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), from: s => atob(s.replace(/-/g, '+').replace(/_/g, '/')) }
/** Four letters that change if any part of a code is missing or mistyped. */
const check = text => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return b64.to(String.fromCharCode((h >>> 16) & 255, (h >>> 8) & 255, h & 255)) }
const hexToBin = hex => hex.split(':').map(h => String.fromCharCode(parseInt(h, 16))).join('')
const binToHex = bin => Array.from(bin, c => c.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase()).join(':')

/** Squeezes a session description down to the few things that differ between two devices. */
export function pack(sdp) {
  const line = name => { const m = new RegExp(`^a=${name}:(.*)$`, 'm').exec(sdp); return m ? m[1].trim() : '' }
  const cands = []
  for (const m of sdp.matchAll(/^a=candidate:\S+ 1 (\S+) \d+ (\S+) (\d+) typ (\w+)/gm)) {
    if (m[1].toLowerCase() !== 'udp') continue
    const kind = m[4] === 'host' ? 'h' : m[4] === 'srflx' ? 's' : ''
    if (kind && cands.length < 8) cands.push(`${kind}${m[2]}/${m[3]}`)
  }
  const fp = line('fingerprint').replace(/^sha-256 /i, '')
  if (!line('ice-ufrag') || !fp || !cands.length) throw new Error('This device gave no address to connect to. Check that it is online, or on the same Wi-Fi as your friend.')
  // The fingerprint is 32 raw bytes, any of which may look like a line break, so it goes last and is read by position.
  const body = b64.to([line('ice-ufrag'), line('ice-pwd'), cands.join(',')].join('\n') + '\n' + hexToBin(fp))
  return VERSION + body + check(body)
}

/** The reverse: a full description the browser accepts, built from a code. Throws on anything that is not one of ours. */
export function unpack(code, type) {
  code = String(code).trim()
  if (code[0] !== VERSION || code.length > 1200 || !/^[\w-]+$/.test(code)) throw new Error('That is not a code from this game, or it was cut short.')
  const body = code.slice(1, -4)
  if (code.length < 30 || check(body) !== code.slice(-4)) throw new Error('That code was cut short. Copy all of it.')
  let parts, fp
  try { const raw = b64.from(body); fp = raw.slice(-32); parts = raw.slice(0, -33).split('\n') } catch (e) { throw new Error('That code was cut short. Copy all of it.') }
  const [ufrag, pwd, list] = parts
  if (parts.length !== 3 || fp.length !== 32 || !/^[\w+/]{4,256}$/.test(ufrag) || !/^[\w+/]{22,256}$/.test(pwd)) throw new Error('That code was cut short. Copy all of it.')
  const cands = list.split(',').map((c, i) => {
    const m = /^([hs])([0-9a-fA-F.:-]+(?:\.local)?)\/(\d{1,5})$/.exec(c)
    if (!m) throw new Error('That code was cut short. Copy all of it.')
    const host = m[1] === 'h'
    return `a=candidate:${i + 1} 1 udp ${(host ? 2122260223 : 1686052607) - i} ${m[2]} ${m[3]} typ ${host ? 'host' : 'srflx raddr 0.0.0.0 rport 0'}`
  })
  const sdp = ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', `a=ice-ufrag:${ufrag}`, `a=ice-pwd:${pwd}`, 'a=ice-options:trickle',
    `a=fingerprint:sha-256 ${binToHex(fp)}`, `a=setup:${type === 'offer' ? 'actpass' : 'active'}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144',
    ...cands, ''].join('\r\n')
  return { type, sdp }
}

function gathered(pc) {
  return new Promise(resolve => {
    if (pc.iceGatheringState === 'complete') return resolve()
    const done = () => { clearTimeout(timer); pc.removeEventListener('icegatheringstatechange', check); resolve() }
    const check = () => { if (pc.iceGatheringState === 'complete') done() }
    const timer = setTimeout(done, GATHER_MS)
    pc.addEventListener('icegatheringstatechange', check)
  })
}

/**
 * One end of a link. `on` gets { open(), close(why), message(data, fast) }.
 * send(data) is reliable and in order; send(data, true) is the fast lane for things that are stale a moment later (inputs,
 * positions): it may drop or reorder, and never waits.
 */
export class Link {
  constructor(on = {}) {
    this.on = on; this.open = false; this.closed = false; this.host = false
    this.rough = null // { lag, jitter, loss } makes the line bad on purpose, for tests
    this.pc = new RTCPeerConnection({ iceServers: STUN })
    this.pc.addEventListener('connectionstatechange', () => {
      const s = this.pc.connectionState
      if (s === 'failed') this.end('The two devices could not reach each other. Some mobile and office networks block direct connections: put one device on Wi-Fi and try again.')
      else if (s === 'disconnected' || s === 'closed') { if (this.open) this.end('The other player dropped out.') }
    })
  }

  wire(ch, fast) {
    ch.binaryType = 'arraybuffer'
    if (fast) this.fast = ch; else this.sure = ch
    ch.addEventListener('open', () => { if (this.sure && this.sure.readyState === 'open' && this.fast && this.fast.readyState === 'open' && !this.open) { this.open = true; if (this.on.open) this.on.open() } })
    ch.addEventListener('close', () => { if (this.open) this.end('The other player dropped out.') })
    ch.addEventListener('message', e => {
      let data
      try { data = JSON.parse(e.data) } catch (_) { return } // only our own plain data is ever read
      if (this.on.message) this.on.message(data, fast)
    })
  }

  /** Host: returns the invite code. */
  async invite() {
    this.host = true
    this.wire(this.pc.createDataChannel('sure', { negotiated: true, id: 0 }), false)
    this.wire(this.pc.createDataChannel('fast', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }), true)
    await this.pc.setLocalDescription(await this.pc.createOffer())
    await gathered(this.pc)
    return pack(this.pc.localDescription.sdp)
  }

  /** Friend: takes the invite code, returns the reply code. */
  async join(invite) {
    this.wire(this.pc.createDataChannel('sure', { negotiated: true, id: 0 }), false)
    this.wire(this.pc.createDataChannel('fast', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }), true)
    await this.pc.setRemoteDescription(unpack(invite, 'offer'))
    await this.pc.setLocalDescription(await this.pc.createAnswer())
    await gathered(this.pc)
    return pack(this.pc.localDescription.sdp)
  }

  /** Host: takes the friend's reply code. The link opens a moment later. */
  async accept(reply) {
    if (this.pc.signalingState !== 'have-local-offer') return
    await this.pc.setRemoteDescription(unpack(reply, 'answer'))
  }

  send(data, fast) {
    const ch = fast ? this.fast : this.sure
    if (!this.open || !ch || ch.readyState !== 'open') return false
    if (fast && ch.bufferedAmount > 16384) return false // behind already: newer data is on its way
    const text = JSON.stringify(data)
    if (this.rough) { // tests only: a slow, lossy line
      if (fast && Math.random() < this.rough.loss) return true
      setTimeout(() => { try { if (ch.readyState === 'open') ch.send(text) } catch (e) {} }, this.rough.lag + (fast ? Math.random() * this.rough.jitter : 0))
      return true
    }
    try { ch.send(text); return true } catch (e) { return false }
  }

  end(why) {
    if (this.closed) return
    this.closed = true; this.open = false
    try { this.pc.close() } catch (e) {}
    if (why && this.on.close) this.on.close(why)
  }
}

export const linkWorks = () => typeof RTCPeerConnection === 'function'
export const inviteUrl = (game, code) => `${location.protocol === 'file:' ? SITE : location.href.split('#')[0]}#join=${game}.${code}`
export const replyUrl = code => `${location.protocol === 'file:' ? SITE : location.href.split('#')[0]}#reply=${code}`

// Codes that arrive as links. An invite starts the game on this page. A reply belongs to the host's page, which is already open
// in another tab with the half-made link, so it is handed over through storage and a channel between tabs.
let invite = null
const REPLY = 'link-reply'
const tabs = typeof BroadcastChannel === 'function' ? new BroadcastChannel('arcadia-link') : null

/** Reads this page's address once. Returns { join: gameId } or { reply: true } when it carried a code. */
export function readAddress() {
  const p = new URLSearchParams(location.hash.slice(1)), join = p.get('join'), reply = p.get('reply')
  if (!join && !reply) return null
  history.replaceState(null, '', location.pathname + location.search) // a reload must not replay a used code
  if (reply) {
    if (!/^[\w-]{20,1200}$/.test(reply)) return null
    write(REPLY, { code: reply, at: Date.now() })
    if (tabs) tabs.postMessage({ reply })
    return { reply: true }
  }
  const m = /^([a-z0-9-]{2,40})\.([\w-]{20,1200})$/.exec(join)
  if (!m) return null
  invite = { game: m[1], code: m[2] }
  return { join: m[1] }
}
/** The invite this page was opened with, for that game. Given out once. */
export function takeInvite(game) { if (!invite || invite.game !== game) return null; const c = invite.code; invite = null; return c }

/** Host: calls back with a reply code that reached another tab of this browser. Returns a function that stops listening. */
export function waitForReply(got) {
  const since = Date.now() - 1000
  const check = () => { const r = read(REPLY); if (r && r.at >= since && typeof r.code === 'string') { remove(REPLY); got(r.code) } }
  const heard = e => { if (e.data && typeof e.data.reply === 'string') { remove(REPLY); got(e.data.reply) } }
  if (tabs) tabs.addEventListener('message', heard)
  window.addEventListener('storage', check); document.addEventListener('visibilitychange', check); window.addEventListener('focus', check)
  const timer = setInterval(check, 1000)
  return () => { if (tabs) tabs.removeEventListener('message', heard); window.removeEventListener('storage', check); document.removeEventListener('visibilitychange', check); window.removeEventListener('focus', check); clearInterval(timer) }
}

/** Is this page holding an invite for that game? */
export const hasInvite = game => !!invite && invite.game === game

/** Hands a link to the device's share sheet, or copies it where there is none. Resolves 'shared', 'copied', 'cancelled' or 'failed'. */
export async function share(url, text) {
  try { if (navigator.share) { await navigator.share({ title: 'Arcadia', text, url }); return 'shared' } } catch (e) { if (e && e.name === 'AbortError') return 'cancelled' }
  return await copyText(url) ? 'copied' : 'failed'
}
export async function copyText(text) { try { await navigator.clipboard.writeText(text); return true } catch (e) { return false } }
