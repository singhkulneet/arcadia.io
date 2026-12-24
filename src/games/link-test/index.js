// A trial of joining two devices by trading codes (src/core/link.js). Each player moves a dot and sees the other's,
// with the round-trip time and how much of the fast lane is arriving. It exists to find out, on real phones and real
// networks, whether online matches will feel good before a whole game is built on it.
import { h } from '../../shell/dom.js'
import { Link, linkWorks, inviteUrl, replyUrl, takeInvite, waitForReply } from '../../core/link.js'

const ID = 'link-test'
const CSS = `
.lt{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:calc(var(--st) + 8px) calc(var(--sr) + 56px) calc(var(--sb) + 22px) calc(var(--sl) + 12px);box-sizing:border-box}
.lt-card{pointer-events:auto;max-width:520px;width:100%;max-height:100%;overflow-y:auto;box-sizing:border-box;background:rgba(10,20,32,.94);border:1px solid rgba(127,227,255,.35);border-radius:16px;padding:16px 18px;display:flex;flex-direction:column;gap:10px;color:#eef6ff}
.lt-card h2{margin:0;font-size:21px;color:#ffcf5c}.lt-card p{margin:0;font-size:14px;line-height:1.4;opacity:.92}.lt-card p.err{color:#ff9a8a;opacity:1}
.lt-card b.step{color:#7fe3ff}
.lt-row{display:flex;flex-wrap:wrap;gap:8px}
.lt-card button{font:inherit;font-weight:700;min-height:44px;padding:8px 16px;border-radius:11px;border:2px solid rgba(127,227,255,.4);background:rgba(30,58,84,.9);color:#eef6ff}
.lt-card button.primary{background:#ffcf5c;border-color:#ffe6a3;color:#231a00}
.lt-card button:focus{outline:none;box-shadow:0 0 0 3px rgba(255,207,92,.5)}
.lt-card input{font:inherit;min-height:44px;flex:1 1 160px;min-width:0;box-sizing:border-box;padding:6px 10px;border-radius:10px;border:2px solid rgba(127,227,255,.4);background:#07111c;color:#eef6ff}
.lt-hud{position:absolute;left:calc(var(--sl) + 12px);top:calc(var(--st) + 10px);font-size:15px;line-height:1.5;color:#eef6ff;text-shadow:0 1px 3px #000;white-space:pre}
.lt-leave{position:absolute;pointer-events:auto;left:50%;transform:translateX(-50%);top:calc(var(--st) + 8px);min-height:40px;padding:6px 16px;border-radius:99px;border:2px solid rgba(255,255,255,.4);background:rgba(10,20,32,.8);color:#fff;font:inherit;font-weight:700}
`

export default {
  id: ID,
  saveVersion: 1,
  newSave: () => ({ links: 0, best: 0 }),
  describe: d => d.links ? `${d.links} link${d.links === 1 ? '' : 's'} made, quickest ${d.best} ms` : 'No link made yet',
  controls: {
    sets: {
      menu: { ui: true },
      play: {
        axes: { x: { neg: ['ArrowLeft', 'KeyA'], pos: ['ArrowRight', 'KeyD'], pad: 'LX', label: 'Move' }, y: { neg: ['ArrowUp', 'KeyW'], pos: ['ArrowDown', 'KeyS'], pad: 'LY' } },
        touch: { left: { type: 'stick', x: 'x', y: 'y' }, right: null },
      },
    },
    start: 'menu',
  },
  async create(ctx) {
    const g = ctx.canvas.getContext('2d', { alpha: false })
    const style = h('style', CSS), root = h('div')
    ctx.ui.append(style, root)
    let view = ctx.view, link = null, stopWaiting = null, phase = 'menu', time = 0
    const me = { x: -0.2, y: 0 }, them = { x: 0.2, y: 0, tx: 0.2, ty: 0 }
    const net = { seq: 0, got: 0, last: -1, lost: 0, rtt: 0, rate: 0, window: 0, windowAt: 0, pingAt: 0 }

    const show = (...kids) => { root.replaceChildren(h('div.lt', h('div.lt-card', ...kids))); const f = root.querySelector('[data-first]') || root.querySelector('button'); if (f) f.focus({ preventScroll: true }) }
    const drop = () => { if (stopWaiting) { stopWaiting(); stopWaiting = null } if (link) { link.end(); link = null } }
    const fail = (title, why, again) => { drop(); phase = 'menu'; ctx.setControls('menu'); show(h('h2', title), h('p.err', why), h('div.lt-row', h('button.primary', { 'data-first': true, onclick: again || home }, 'Try again'), h('button', { onclick: home }, 'Back'))) }

    async function give(url, what) {
      try { if (navigator.share) { await navigator.share({ title: 'Arcadia', text: what, url }); return } } catch (e) { if (e && e.name === 'AbortError') return }
      try { await navigator.clipboard.writeText(url); ctx.toast('Link copied. Paste it into a message to your friend.') } catch (e) { ctx.toast('Could not copy. Use the Share button of your browser.') }
    }
    const copy = async url => { try { await navigator.clipboard.writeText(url); ctx.toast('Link copied') } catch (e) { ctx.toast('Could not copy here. Use Share.') } }
    const codeOf = text => { const t = String(text).trim(), m = /#(?:reply|join)=(?:[a-z0-9-]+\.)?([\w-]+)/.exec(t); return m ? m[1] : t }

    function newLink() {
      return new Link({
        open() {
          if (stopWaiting) { stopWaiting(); stopWaiting = null }
          phase = 'play'; ctx.setControls('play'); ctx.audio.play('win')
          Object.assign(net, { seq: 0, got: 0, last: -1, lost: 0, rtt: 0, rate: 0, window: 0, windowAt: time, pingAt: 0 })
          me.x = link.host ? -0.2 : 0.2; me.y = 0
          ctx.save.data.links++; ctx.save.commit()
          root.replaceChildren(h('div.lt-hud'), h('button.lt-leave', { onclick() { drop(); home() } }, 'Leave'))
        },
        close(why) { fail('Link lost', why) },
        message(d, fast) {
          if (!d || typeof d !== 'object') return
          if (fast && d.t === 'p' && Number.isFinite(d.x) && Number.isFinite(d.y) && Number.isInteger(d.n)) {
            if (d.n <= net.last) return // late arrival
            if (net.last >= 0) net.lost += d.n - net.last - 1
            net.last = d.n; net.got++; net.window++
            them.tx = Math.max(-1, Math.min(1, d.x)); them.ty = Math.max(-1, Math.min(1, d.y))
          } else if (d.t === 'ping' && Number.isFinite(d.at)) link.send({ t: 'pong', at: d.at })
          else if (d.t === 'pong' && Number.isFinite(d.at)) {
            net.rtt = Math.max(0, Math.round(performance.now() - d.at))
            const best = ctx.save.data.best; if (!best || net.rtt < best) { ctx.save.data.best = Math.max(1, net.rtt) }
          }
        },
      })
    }

    function home() {
      drop(); phase = 'menu'; ctx.setControls('menu')
      if (!linkWorks()) return show(h('h2', 'Link Test'), h('p.err', 'This browser cannot make direct connections, so online play will not work in it.'), h('div.lt-row', h('button', { onclick: () => ctx.exit() }, 'Back to menu')))
      show(h('h2', 'Link Test'),
        h('p', 'Join a friend over the internet with no server: one of you hosts and sends a link, the other sends a link back. Then each of you moves a dot and sees how quick the connection is.'),
        h('div.lt-row', h('button.primary', { 'data-first': true, onclick: host }, 'Host: make an invite'), h('button', { onclick: () => joinAsk() }, 'Join with a code'), h('button', { onclick: () => ctx.exit() }, 'Back to menu')))
    }

    async function host() {
      drop(); show(h('h2', 'Making your invite…'), h('p', 'Finding this device\'s address. This takes a few seconds.'))
      let code
      try { link = newLink(); code = await link.invite() } catch (e) { return fail('No invite', e.message, host) }
      const url = inviteUrl(ID, code), err = h('p.err'), field = h('input', { type: 'text', placeholder: 'or paste their code here', autocapitalize: 'off', autocomplete: 'off', spellcheck: false, 'aria-label': 'Reply code' })
      const take = async text => { err.textContent = ''; try { await link.accept(codeOf(text)); err.textContent = ''; status.textContent = 'Code accepted. Connecting…' } catch (e) { err.textContent = e.message } }
      const status = h('p', 'Waiting for their reply…')
      stopWaiting = waitForReply(take)
      show(h('h2', 'Host'),
        h('p', h('b.step', 'Step 1. '), 'Send this invite link to your friend.'),
        h('div.lt-row', h('button.primary', { 'data-first': true, onclick: () => give(url, 'Join my game in Arcadia') }, 'Share invite link'), h('button', { onclick: () => copy(url) }, 'Copy link')),
        h('p', h('b.step', 'Step 2. '), 'They send a link back. Tap it and return here: the game connects by itself. Do this within a minute or two, or make a new invite.'),
        h('div.lt-row', field, h('button', { onclick: () => take(field.value) }, 'Connect')),
        status, err,
        h('div.lt-row', h('button', { onclick: host }, 'New invite'), h('button', { onclick: home }, 'Back')))
    }

    function joinAsk(problem) {
      drop()
      const field = h('input', { type: 'text', placeholder: 'paste the invite link or code', autocapitalize: 'off', autocomplete: 'off', spellcheck: false, 'aria-label': 'Invite code' })
      show(h('h2', 'Join'), h('p', 'Tapping your friend\'s invite link brings you straight here. If it did not, paste the link or code.'), problem ? h('p.err', problem) : null,
        h('div.lt-row', field, h('button.primary', { 'data-first': true, onclick: () => field.value.trim() ? join(codeOf(field.value)) : field.focus() }, 'Join')),
        h('div.lt-row', h('button', { onclick: home }, 'Back')))
    }

    async function join(invite) {
      drop(); show(h('h2', 'Making your reply…'), h('p', 'Finding this device\'s address. This takes a few seconds.'))
      let code
      try { link = newLink(); code = await link.join(invite) } catch (e) { drop(); return joinAsk(e.message || 'That invite did not work. Ask for a new one.') }
      const url = replyUrl(code)
      show(h('h2', 'Almost there'),
        h('p', h('b.step', 'Last step. '), 'Send this reply link back to your friend, then stay on this screen. The game starts when they tap it.'),
        h('div.lt-row', h('button.primary', { 'data-first': true, onclick: () => give(url, 'My reply code for Arcadia') }, 'Share reply link'), h('button', { onclick: () => copy(url) }, 'Copy link')),
        h('p', 'Waiting for your friend…'),
        h('div.lt-row', h('button', { onclick: home }, 'Back')))
    }

    const invited = takeInvite(ID)
    if (invited) join(invited); else home()

    return {
      update(dt) {
        time += dt
        if (phase !== 'play' || !link) return
        const sp = 0.9
        me.x = Math.max(-1, Math.min(1, me.x + ctx.input.axis('x') * sp * dt)); me.y = Math.max(-1, Math.min(1, me.y + ctx.input.axis('y') * sp * dt))
        them.x += (them.tx - them.x) * 0.35; them.y += (them.ty - them.y) * 0.35
        link.send({ t: 'p', n: net.seq++, x: +me.x.toFixed(4), y: +me.y.toFixed(4) }, true)
        if (time - net.pingAt >= 0.5) { net.pingAt = time; link.send({ t: 'ping', at: performance.now() }) }
        if (time - net.windowAt >= 1) {
          net.rate = net.window; net.window = 0; net.windowAt = time
          const total = net.got + net.lost, hud = root.querySelector('.lt-hud')
          if (hud) hud.textContent = `Round trip ${net.rtt} ms\nUpdates ${net.rate} a second\nLost ${total ? (100 * net.lost / total).toFixed(1) : '0.0'}%`
        }
      },
      render() {
        const w = ctx.canvas.width, ht = ctx.canvas.height, s = Math.min(w, ht) * 0.42, cx = w / 2, cy = ht / 2
        g.fillStyle = '#0d1b2a'; g.fillRect(0, 0, w, ht)
        g.strokeStyle = 'rgba(127,227,255,.25)'; g.lineWidth = Math.max(2, s * 0.01); g.strokeRect(cx - s, cy - s, s * 2, s * 2)
        const pulse = 1 + 0.06 * Math.sin(time * 4)
        const dot = (p, color, r) => { g.fillStyle = color; g.beginPath(); g.arc(cx + p.x * s, cy + p.y * s, r, 0, 7); g.fill() }
        if (phase === 'play') { dot(them, link && link.host ? '#7fe3ff' : '#ffcf5c', s * 0.07); dot(me, link && link.host ? '#ffcf5c' : '#7fe3ff', s * 0.07 * pulse) }
        else { dot({ x: Math.cos(time) * 0.5, y: Math.sin(time) * 0.5 }, '#ffcf5c', s * 0.05); dot({ x: -Math.cos(time) * 0.5, y: -Math.sin(time) * 0.5 }, '#7fe3ff', s * 0.05) }
      },
      resize(v) { view = v; ctx.canvas.width = Math.round(v.w * v.dpr); ctx.canvas.height = Math.round(v.h * v.dpr) },
      setQuality() {},
      beforeSave() {},
      destroy() { drop(); root.remove(); style.remove() },
      link: () => link, phase: () => phase, net, them, me, // for tests
    }
  },
}
