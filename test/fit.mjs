// Finds what a person can't see or reach: text and controls past the edge of the screen, under the notch, cut off by a box that
// doesn't scroll, or squeezed. Runs inside the page, so everything it needs is in here.
export const misfits = ({ inset = [0, 0, 0, 0], root = 'body' } = {}) => {
  const [top, right, bottom, left] = inset, W = innerWidth, H = innerHeight, out = [], shown = []
  const say = (e, why) => { const text = `${e.tagName.toLowerCase()}${e.className && e.className.baseVal === undefined ? '.' + String(e.className).trim().split(/\s+/).join('.') : ''} "${(e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}": ${why}`; if (!out.includes(text)) out.push(text) }
  const scrolls = (s, axis) => /auto|scroll/.test(axis === 'x' ? s.overflowX : s.overflowY)
  for (const e of document.querySelector(root).querySelectorAll('*')) {
    if (e.closest('svg, [inert], #toasts') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const own = [...e.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()), control = e.matches('button, input, select, summary, a[href]')
    if (!own.length && !control) continue
    const boxes = control ? [e.getBoundingClientRect()] : []
    for (const n of own) { const r = document.createRange(); r.selectNodeContents(n); boxes.push(...r.getClientRects()) }
    const clipped = getComputedStyle(e).textOverflow === 'ellipsis'
    for (const b of boxes) { // what is left of it inside the boxes around it, for the overlaps below
      let { left: x0, right: x1, top: y0, bottom: y1 } = b
      for (let p = e; p && p !== document.body; p = p.parentElement) {
        const s = getComputedStyle(p), r = p.getBoundingClientRect()
        if (s.overflowX !== 'visible') { x0 = Math.max(x0, r.left); x1 = Math.min(x1, r.right) }
        if (s.overflowY !== 'visible') { y0 = Math.max(y0, r.top); y1 = Math.min(y1, r.bottom) }
        if (s.position === 'fixed') break
      }
      if (x1 - x0 > 5 && y1 - y0 > 5) shown.push({ e, control, x0, x1, y0, y1 })
    }
    for (let b of boxes) {
      if (b.width < 1 || b.height < 1) continue
      let { left: x0, right: x1, top: y0, bottom: y1 } = b, freeX = false, freeY = false, why = ''
      if (clipped) { const c = e.getBoundingClientRect(); x0 = Math.max(x0, c.left); x1 = Math.min(x1, c.right) }
      // Going up: a box that scrolls may hide part of it, a box that only cuts may not.
      for (let p = e; p && p !== document.documentElement; p = p.parentElement) {
        const s = getComputedStyle(p), r = p.getBoundingClientRect()
        if (p !== e || !own.length) {
          if (scrolls(s, 'x') && p.scrollWidth > p.clientWidth + 1 && p.dataset.swipe !== undefined) freeX = true
          else if (s.overflowX !== 'visible' && !freeX && p !== document.body && (x0 < r.left - 1 || x1 > r.right + 1)) why = `cut off sideways by .${p.className}`
          if (scrolls(s, 'y')) freeY = true
          else if (s.overflowY !== 'visible' && !freeY && p !== document.body && (y0 < r.top - 1 || y1 > r.bottom + 1)) why = `cut off by .${p.className}`
        }
        if (s.position === 'fixed') break
      }
      if (!why && !freeX && (x0 < left - 1 || x1 > W - right + 1)) why = `off the side (${Math.round(x0)} to ${Math.round(x1)} of ${left} to ${W - right})`
      if (!why && !freeY && !e.matches('#stage > .version') && (y0 < top - 1 || y1 > H - bottom + 1)) // that line sits a little into the home bar, to leave games more room
        why = `off the top or bottom (${Math.round(y0)} to ${Math.round(y1)} of ${top} to ${H - bottom})`
      if (why) { say(e, why); break }
    }
  }
  for (const a of shown) for (const b of shown) {
    if (!b.control || a.e === b.e || a.e.contains(b.e) || b.e.contains(a.e) || (a.control && b.control && shown.indexOf(a) > shown.indexOf(b))) continue
    if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 5) say(a.e, `overlaps the button "${(b.e.getAttribute('aria-label') || b.e.textContent).trim().slice(0, 30)}"`)
  }
  return out
}

/** Screens to check, with the parts a phone's notch and home bar take: top, right, bottom, left. */
export const SCREENS = {
  'small phone upright': [360, 640, [24, 0, 0, 0]], 'small phone sideways': [640, 360, [0, 0, 0, 0]],
  'iPhone upright': [390, 844, [47, 0, 34, 0]], 'iPhone sideways': [844, 390, [0, 47, 21, 47]],
  'big iPhone upright': [430, 932, [59, 0, 34, 0]], 'big iPhone sideways': [932, 430, [0, 59, 21, 59]],
  'tablet': [820, 1180, [24, 0, 20, 0]], 'laptop': [1280, 720, [0, 0, 0, 0]], 'desktop': [1920, 1080, [0, 0, 0, 0]], 'small window': [700, 500, [0, 0, 0, 0]],
}
export async function openAt(browser, url, name, extra = {}) {
  const [width, height, inset] = SCREENS[name], phone = /hone|tablet/.test(name)
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone, ...extra }), page = await ctx.newPage()
  await (await ctx.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: inset[0], right: inset[1], bottom: inset[2], left: inset[3] } })
  await page.goto(url)
  return { ctx, page, inset }
}
