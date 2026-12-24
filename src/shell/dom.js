/** h('button.primary', { onclick }, 'Play') */
export function h(spec, props, ...kids) {
  const [tag, ...cls] = spec.split('.')
  const el = document.createElement(tag || 'div')
  if (cls.length) el.className = cls.join(' ')
  if (props && (props.nodeType || typeof props !== 'object' || Array.isArray(props))) { kids.unshift(props); props = null }
  for (const k in props || {}) {
    const v = props[k]
    if (v == null || v === false) continue
    if (k.startsWith('on')) el[k] = v
    else if (k === 'html') el.innerHTML = v // only ever our own static markup
    else if (k in el && k !== 'list' && k !== 'role') el[k] = v
    else el.setAttribute(k, v === true ? '' : v)
  }
  el.append(...kids.flat().filter(x => x != null && x !== false))
  return el
}

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
export function ago(t) {
  const s = Math.max(0, (Date.now() - t) / 1000)
  if (s < 45) return 'just now'
  if (s < 3600) return rtf.format(-Math.max(1, Math.round(s / 60)), 'minute')
  if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour')
  if (s < 86400 * 14) return rtf.format(-Math.round(s / 86400), 'day')
  return new Date(t).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })
}
export function played(sec) {
  const m = Math.round(sec / 60)
  return m < 1 ? 'under a minute played' : m < 60 ? `${m} min played` : `${Math.floor(m / 60)} h ${m % 60} min played`
}

/** kind 'news' stands out and stays longer. */
export function toast(text, kind) {
  const el = h('div.toast' + (kind ? '.' + kind : ''), text), stay = kind ? 5200 : 3200
  document.getElementById('toasts').append(el)
  setTimeout(() => el.classList.add('out'), stay)
  setTimeout(() => el.remove(), stay + 400)
}

// ---- layers: one screen is live at a time, the ones under it are inert
const layers = []
export const topLayer = () => layers[layers.length - 1]

/** build(close) returns the element. Options: onBack (Escape, B button), replace the default of closing. */
export function openLayer(build, { onBack, className = '', focus = true } = {}) {
  const from = document.activeElement
  const layer = { el: null, onBack: null }
  const close = () => {
    const i = layers.indexOf(layer)
    if (i < 0) return
    layers.splice(i, 1)
    layer.el.remove()
    layers.forEach((l, j) => { l.el.inert = j !== layers.length - 1 })
    if (from && from.isConnected) from.focus({ preventScroll: true })
  }
  layer.close = close
  layer.onBack = onBack === undefined ? close : onBack
  layer.el = h('div.layer' + (className ? '.' + className : ''), build(close))
  layers.forEach(l => { l.el.inert = true })
  layers.push(layer)
  document.getElementById('app').append(layer.el)
  const first = layer.el.querySelector('[data-first]') || focusables(layer.el)[0]
  if (first && focus) first.focus({ preventScroll: true })
  return layer
}

/** A dialog. actions: [{ label, primary, danger, run }]. Resolves with the action's `value`, or null when dismissed. */
export function ask(title, body, actions) {
  return new Promise(done => {
    openLayer(close => h('div.sheet.small', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('h2', title), ...[body].flat().map(b => typeof b === 'string' ? h('p', b) : b),
      h('div.row.end', actions.map((a, i) => h('button' + (a.primary ? '.primary' : a.danger ? '.danger' : ''), {
        disabled: a.disabled, 'data-first': i === actions.length - 1, onclick() { close(); done(a.value) },
      }, a.label)))), { onBack: null, className: 'dim' })
    const l = topLayer(); l.onBack = () => { l.close(); done(null) }
  })
}

// ---- moving the focus with arrows or a controller
const focusables = root => Array.from(root.querySelectorAll('button, input, select, a[href], summary')).filter(e => !e.disabled && !e.closest('[inert]') && e.offsetParent !== null)

export function moveFocus(dir, root) {
  const list = focusables(root)
  const cur = document.activeElement
  if (!list.length) return
  if (!list.includes(cur)) { (root.querySelector('[data-first]') || list[0]).focus(); return }
  if (cur.type === 'range' && (dir === 'left' || dir === 'right')) {
    cur[dir === 'left' ? 'stepDown' : 'stepUp'](); cur.dispatchEvent(new Event('input')); return
  }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2
  const horizontal = dir === 'left' || dir === 'right', sign = dir === 'left' || dir === 'up' ? -1 : 1
  let best = null, score = Infinity
  for (const e of list) {
    if (e === cur) continue
    const b = e.getBoundingClientRect(), dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay
    const along = (horizontal ? dx : dy) * sign
    if (along < 4) continue
    const gap = horizontal ? Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)) : Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right))
    const s = along + gap * 3 + Math.abs(horizontal ? dy : dx) * 0.3
    if (horizontal && gap > 30) continue
    if (s < score) { score = s; best = e }
  }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }
}
