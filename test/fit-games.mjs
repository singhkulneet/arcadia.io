// npm run fit [game ...]: opens each game at phone, tablet and desktop sizes, presses its way through the menus,
// and lists everything that is off the screen, under the notch or cut off. Needs `npm run dev` first.
import { resolve } from 'node:path'
import { readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { misfits, openAt } from './fit.mjs'

const FILE = 'file://' + resolve('dist/dev.html'), asked = process.argv.slice(2)
const ids = asked.length ? asked : (await readdir('src/games')).filter(d => d !== 'sandbox' && existsSync(`src/games/${d}/info.js`))
const browser = await chromium.launch(), jobs = []
for (const id of ids) {
  const { orientation = 'landscape' } = (await import(resolve(`src/games/${id}/info.js`))).default
  for (const size of ['small phone sideways', 'iPhone sideways', 'big iPhone sideways', 'small phone upright', 'iPhone upright', 'laptop', 'small window'])
    if (!/upright/.test(size) || orientation !== 'landscape') jobs.push([id, size])
}
// A game draws its menus in its own box, or in a layer from the shell.
const BUTTONS = '.gameui button, #app > .layer:not(.base):not([inert]) button'
const found = new Map(), seen = new Map()

async function walk(id, size) {
  const { ctx, page, inset } = await openAt(browser, `${FILE}#play=${id}&quality=saver`, size), been = new Set()
  page.setDefaultTimeout(30000)
  const start = async () => {
    await page.waitForFunction(() => window.__shell.session && __shell.session.running)
    await page.waitForFunction(b => document.querySelector(b), BUTTONS, { timeout: 2500 }).catch(() => {}) // some games show their menu a moment later
  }
  await start()
  for (let step = 0, trips = 0; step < 30 && trips < 4; step++) {
    const screen = await page.evaluate(() => { if (!__shell.session) return null; __shell.step(12); const s = __shell.session; return s ? { set: s.controlsName, menu: !!s.game.controls.sets[s.controlsName].ui, text: [...document.querySelectorAll('.gameui, #app > .layer:not(.base)')].map(e => e.innerText).join(' ').replace(/\d/g, '').slice(0, 60) } : null })
    if (screen) for (const m of await page.evaluate(misfits, { inset, root: 'body' })) { const k = `${id}: ${m.replace(/\(.*\)$/, '')}`; found.set(k, [...new Set([...(found.get(k) || []), size])]) }
    // The button that carries on should be in view without scrolling on the phones the owner plays on.
    if (screen && size.includes('iPhone')) for (const label of await page.evaluate(() => [...document.querySelectorAll('.gameui button.go, .gameui button.primary, #app > .layer:not(.base) button.primary')].filter(b => {
      const r = b.getBoundingClientRect(); let y0 = 0, y1 = innerHeight
      for (let p = b.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowY !== 'visible') { const q = p.getBoundingClientRect(); y0 = Math.max(y0, q.top); y1 = Math.min(y1, q.bottom) }
      return b.checkVisibility() && (r.top < y0 - 1 || r.bottom > y1 + 1)
    }).map(b => b.textContent.trim().slice(0, 40)))) { const k = `${id}: the button "${label}" is only there after scrolling`; found.set(k, [...new Set([...(found.get(k) || []), size])]) }
    if (screen) { const k = `${id}/${size}`; seen.set(k, (seen.get(k) || new Set()).add(screen.set + screen.text)); if (process.env.SHOTS) await page.screenshot({ path: `/tmp/g-${id}-${size}-${step}.jpg`.replaceAll(' ', '_'), type: 'jpeg', quality: 70 }) }
    // Press something new. Once in play, or with nothing new, start again and take another way through.
    const pressed = screen && (screen.menu || !step) && await page.evaluate(([been, buttons]) => {
      const all = [...document.querySelectorAll(buttons)].filter(b => !b.disabled && b.checkVisibility() && !/arcade menu|arcadia|^exit|^back to menu|port verity/i.test(b.textContent))
      const key = b => (b.textContent || b.getAttribute('aria-label')).replace(/\d/g, '').trim().slice(0, 40), next = all.find(b => !been.includes(key(b)))
      if (!next) return null
      const k = key(next); next.click(); return k
    }, [[...been], BUTTONS])
    if (pressed != null && pressed !== false) been.add(pressed)
    else { trips++; await page.reload(); await start() }
  }
  await ctx.close()
}
await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) await walk(...j).catch(e => found.set(`${j[0]}: could not be checked, ${e.message.split('\n')[0]}`, [j[1]])) }))
await browser.close()
for (const id of ids) {
  const mine = [...found].filter(([k]) => k.startsWith(id + ':')), screens = Math.max(0, ...[...seen].filter(([k]) => k.startsWith(id + '/')).map(([, v]) => v.size))
  console.log(`${mine.length ? 'FAIL' : 'ok  '} ${id}, up to ${screens} screens`)
  for (const [k, sizes] of mine) console.log(`     ${k.slice(id.length + 2)} at ${sizes.join(', ')}`)
}
process.exitCode = found.size ? 1 : 0
