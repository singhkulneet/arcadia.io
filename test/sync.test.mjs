import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import vm from 'node:vm'
import { webcrypto } from 'node:crypto'
import { FakeGitHub } from './fake-github.mjs'

const code = (await build({ stdin: { contents: `export * as S from './src/core/saves.js'; export { Sync } from './src/core/sync.js'; export { device } from './src/core/settings.js'`, resolveDir: process.cwd() }, bundle: true, write: false, format: 'iife', globalName: 'out' })).outputFiles[0].text

/** A separate "device": its own storage, sharing one GitHub. */
function makeDevice(name, hub) {
  const m = new Map()
  const localStorage = { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), get length() { return m.size } }
  const window = { localStorage }
  const box = {
    window, localStorage, crypto: webcrypto, navigator: { userAgent: name, maxTouchPoints: 0, onLine: true }, matchMedia: () => ({ matches: false }),
    AbortController, TextEncoder, btoa, console, setTimeout: (f, ms) => { const t = setTimeout(f, ms); t.unref(); return t }, clearTimeout, structuredClone,
    fetch: async (url, o) => { if (hub.offline) throw new TypeError('Failed to fetch'); const r = hub.handle(o.method, url, o.headers, o.body); return { ok: r.status < 300, status: r.status, text: async () => r.body, json: async () => JSON.parse(r.body) } },
  }
  vm.runInNewContext(code + ';globalThis.out = out', box)
  const { S, Sync, device } = box.out
  device.name = name
  const sync = new Sync(['neon-apex'])
  const save = (cash, slot = 'auto') => S.writeSave('neon-apex', slot, { data: { cash }, difficulty: 'fun', summary: `$${cash}`, playSeconds: 5, saveVersion: 1 })
  const cash = (slot = 'auto') => { const s = S.getSave('neon-apex', slot); return s && s.data.cash }
  return { storage: m, S, sync, save, cash, connect: () => sync.connect('me/arcadia-saves', hub.token), conflicts: () => Object.keys(S.conflicts()) }
}
async function pair() {
  const hub = new FakeGitHub(), phone = makeDevice('iPhone', hub), mac = makeDevice('Mac', hub)
  phone.save(100); assert.equal(await phone.connect(), true); assert.equal(await mac.connect(), true)
  assert.equal(mac.cash(), 100)
  return { hub, phone, mac }
}

test('a save moves from one device to the other and back', async () => {
  const { phone, mac } = await pair()
  mac.save(200); await mac.sync.run(); await phone.sync.run()
  assert.equal(phone.cash(), 200)
  phone.save(300); phone.save(310); await phone.sync.run(); await mac.sync.run()
  assert.equal(mac.cash(), 310)
  assert.deepEqual(mac.conflicts(), [])
})

test('the access key never leaves the device except as the request header', async () => {
  const { hub, phone } = await pair()
  phone.save(1, '1'); await phone.sync.run()
  assert.ok(hub.requests.length > 5)
  for (const r of hub.requests) assert.ok(!r.includes(hub.token) && r.startsWith('https://api.github.com/'), 'no key in a URL or a body')
  for (const text of hub.blobs.values()) assert.ok(!text.includes(hub.token), 'no key in a synced save')
  assert.ok(!JSON.stringify(phone.S.getSave('neon-apex', '1')).includes(hub.token), 'no key in an exported save')
  phone.sync.disconnect()
  assert.ok(![...phone.storage.values()].some(v => v.includes(hub.token)), 'stopping sync erases the key')
})

test('nothing is written when nothing changed', async () => {
  const { hub, phone, mac } = await pair()
  const n = hub.commits.length
  await phone.sync.run(); await mac.sync.run()
  assert.equal(hub.commits.length, n)
})

for (const choice of ['mine', 'theirs', 'both']) test(`both devices played offline, keep ${choice}`, async () => {
  const { phone, mac } = await pair()
  phone.save(111); mac.save(222)
  await phone.sync.run(); await mac.sync.run()
  assert.deepEqual(mac.conflicts(), ['neon-apex/auto'])
  assert.equal(mac.cash(), 222, 'nothing is overwritten before the choice')
  await mac.sync.run(); assert.equal(mac.conflicts().length, 1)
  mac.S.resolveConflict('neon-apex', 'auto', choice, '1')
  await mac.sync.run(); await phone.sync.run()
  const want = choice === 'theirs' ? 111 : 222
  assert.equal(mac.cash(), want); assert.equal(phone.cash(), want)
  if (choice === 'both') { assert.equal(mac.cash('1'), 111); assert.equal(phone.cash('1'), 111) }
  assert.deepEqual([...mac.conflicts(), ...phone.conflicts()], [])
})

test('deleting reaches the other device, but never beats newer progress', async () => {
  const { phone, mac } = await pair()
  phone.save(5, '2'); await phone.sync.run(); await mac.sync.run()
  mac.S.deleteSave('neon-apex', '2'); await mac.sync.run(); await phone.sync.run()
  assert.equal(phone.cash('2'), null)
  phone.save(6, '2'); await phone.sync.run(); await mac.sync.run(); assert.equal(mac.cash('2'), 6)
  mac.S.deleteSave('neon-apex', '2'); phone.save(7, '2')
  await phone.sync.run(); await mac.sync.run(); await phone.sync.run()
  assert.equal(mac.cash('2'), 7); assert.equal(phone.cash('2'), 7)
  mac.save(8, '2'); phone.S.deleteSave('neon-apex', '2')
  await phone.sync.run(); await mac.sync.run(); await phone.sync.run()
  assert.equal(mac.cash('2'), 8); assert.equal(phone.cash('2'), 8)
})

test('the autosave of a running game is not swapped underneath it', async () => {
  const { phone, mac } = await pair()
  mac.sync.activeGame = 'neon-apex'
  phone.save(500); await phone.sync.run(); await mac.sync.run()
  assert.equal(mac.cash(), 100)
  mac.sync.activeGame = null; await mac.sync.run(); assert.equal(mac.cash(), 500)
})

test('offline, bad key, website repo and a damaged file leave local saves alone', async () => {
  const { hub, phone, mac } = await pair()
  hub.offline = true; phone.save(9)
  assert.equal(await phone.sync.run(), false); assert.equal(phone.sync.state, 'offline')
  hub.offline = false; await phone.sync.run(); await mac.sync.run(); assert.equal(mac.cash(), 9)
  const sha = hub.files.get('saves/neon-apex/auto.json'); hub.blobs.set('bad', '{"v":1'); hub.files.set('saves/neon-apex/auto.json', 'bad')
  assert.equal(await mac.sync.run(), false); assert.equal(mac.sync.state, 'error'); assert.equal(mac.cash(), 9)
  hub.files.set('saves/neon-apex/auto.json', sha)
  await assert.rejects(mac.sync.connect('me/arcadia-saves', 'x'.repeat(30)), /does not accept/)
  hub.hasPages = true
  await assert.rejects(mac.sync.connect('me/arcadia-saves', hub.token), /website/)
  hub.hasPages = false; hub.isPrivate = false
  assert.equal(await mac.sync.connect('me/arcadia-saves', hub.token), true, 'a public saves repo is fine')
})

test('markup in a save from outside is removed before it is kept', async () => {
  const box = { window: { localStorage: null }, navigator: { userAgent: 'x' }, matchMedia: () => ({ matches: false }), crypto: webcrypto, structuredClone, console }
  vm.createContext(box); vm.runInContext(code + ';this.out = out', box)
  const evil = '<img src=x onerror=alert(1)>'
  const raw = JSON.parse(`{"v":1,"game":"g","slot":"1","rev":"r","savedAt":1,"name":"${evil}","summary":"${evil}","device":{"id":"d","name":"${evil}"},"data":{"cash":"${evil}","list":[{"a":"${evil}"}],"${evil}":1,"__proto__":{"bad":true},"house":"Sam's & Jo's \\"rule\\""}}`)
  const r = box.out.S.validate(raw, ['g'])
  assert.doesNotMatch(JSON.stringify(r), /[<>]/)
  assert.equal(r.data.bad, undefined)
  assert.equal(r.data.house, `Sam's & Jo's "rule"`)
})
