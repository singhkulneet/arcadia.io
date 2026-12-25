// Brasswake's menus: plain buttons over a slow flight round the chosen map.
import { el, button } from './dom.js'
import { mapPicture } from './hud.js'
import { maps } from './maps.js'
import { WEAPONS, CLASSES, MODES, weapon, isPrimary, levelOf, unlocked, TEAMS } from './data.js'
import { MISSIONS, CAST } from './story.js'

export const starKey = (mode, map) => `${mode === 'tdm' || mode === 'ffa' ? 'dm' : mode}:${map}`
const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n)

/** app: { save, sound(name), start(cfg), exit(), preview(mapId, mode), commit(), online(), device() } */
export function createScreens(root, app) {
  const save = app.save
  let node = null
  const pics = new Map()
  const pic = map => { if (!pics.has(map.id)) pics.set(map.id, mapPicture(map, 3)); const src = pics.get(map.id), c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c }

  function show(title, o, ...body) {
    if (node) node.remove()
    const head = el('div.bw-head', o.back ? button('back', () => { app.sound('back'); o.back() }, '‹ Back') : null, el('h2' + (o.logo ? '.bw-logo' : ''), title), el('div.grow'), ...(o.right || []))
    node = el('div.bw-screen' + (o.clear ? '.clear' : ''), head, el('div.bw-body', ...body))
    root.append(node)
    const first = node.querySelector('[data-first]') || node.querySelector('button.go') || node.querySelector('button')
    if (first && app.device() !== 'touch') first.focus({ preventScroll: true })
    return node
  }
  const go = (label, f) => { const b = button('go', () => { app.sound('confirm'); f() }, label); b.dataset.first = '1'; return b }
  const btn = (label, sub, f, pressed) => { const b = button('', () => { app.sound('click'); f() }, label, sub ? el('small', sub) : null); if (pressed != null) b.setAttribute('aria-pressed', String(pressed)); return b }
  const pick = (label, values, cur, set, name = v => v) => el('div.bw-row', el('span', label), ...values.map(v => btn(name(v), '', () => set(v), v === cur)))
  const rank = () => { const l = levelOf(save.xp); return el('div.bw-rank', el('b', `Rank ${l.level}`), el('span', Object.assign(el('i'), { style: `width:${Math.round(l.into / l.need * 100)}%` })), `${l.into} / ${l.need} XP`) }

  const api = {
    hide() { if (node) { node.remove(); node = null } },
    get open() { return !!node },
    custom: show, go, btn, note: (text, cls) => el('div.bw-note' + (cls ? '.' + cls : ''), text),

    title() {
      app.preview(save.last.map, save.last.mode)
      const q = save.last, m = MODES[q.mode]
      show('BRASSWAKE', { logo: true, clear: true, right: [go('Play now', () => app.start(app.config(q.mode, q.map)))] },
        rank(),
        el('div.bw-note', `Play now: ${m.name} on ${maps().find(x => x.id === q.map)?.name || maps()[0].name}.`),
        el('div.bw-grid',
          btn('Campaign', save.story.done >= MISSIONS.length ? 'The Brasswake affair: all ten missions done' : `The Brasswake affair: mission ${save.story.done + 1} of ${MISSIONS.length}`, () => api.story()),
          btn('Deathmatch', 'Team or free-for-all against computer soldiers', () => api.setup(save.last.dm || 'tdm')),
          btn('Capture the Flag', 'Take their flag home. Three captures win', () => api.setup('ctf')),
          btn('Deadwake', `Waves of the walking dead. Best: wave ${save.stats.bestWave || 0}`, () => api.setup('zom')),
          btn('Loadout', `${weapon(save.primary).name} and ${weapon(save.secondary).name}`, () => api.loadout()),
          btn('Online with a friend', 'Trade two links and fight side by side', () => app.online()),
          btn('How to play', 'Controls and tips', () => api.help()),
          btn('Options', 'Aim speed, auto shoot, aim help', () => api.options()),
          btn('Exit', 'Back to the arcade', () => app.exit())))
    },

    setup(mode) {
      const M = MODES[mode], dm = mode === 'tdm' || mode === 'ffa'
      if (dm) save.last.dm = mode
      const cur = save.last.mode === mode || (dm && (save.last.mode === 'tdm' || save.last.mode === 'ffa')) ? save.last.map : save.last.map
      app.preview(cur, mode)
      const choose = id => { save.last.map = id; save.last.mode = mode; api.setup(mode) }
      save.last.mode = mode
      const size = mode === 'zom' ? save.squad : mode === 'ffa' ? save.ffa : save.size
      show(M.name, { back: () => api.title(), clear: true, right: [go('Start', () => { app.commit(); app.start(app.config(mode, save.last.map)) })] },
        el('div.bw-note', M.text),
        dm ? pick('Type', ['tdm', 'ffa'], mode, v => api.setup(v), v => MODES[v].name) : null,
        mode === 'zom' ? pick('Squad mates', [0, 1, 2, 3], save.squad, v => { save.squad = v; api.setup(mode) }) : mode === 'ffa' ? pick('Soldiers', [4, 6, 8, 10], save.ffa, v => { save.ffa = v; api.setup(mode) }) : pick('Squad size', [2, 3, 4, 5, 6], save.size, v => { save.size = v; api.setup(mode) }, v => `${v} v ${v}`),
        el('div.bw-maps', ...maps().map(mp => { const s = save.stars[starKey(mode, mp.id)] || 0; const b = btn('', '', () => choose(mp.id), mp.id === cur); b.append(pic(mp), el('span', mp.name), el('em', stars(s))); b.setAttribute('aria-label', mp.name); return b })),
        el('div.bw-note', maps().find(x => x.id === cur).text + (mode === 'zom' ? ' Stars: reach wave 5, 10 and 15.' : ' Stars: win on Fun, Hard and Brutal.')))
      void size
    },

    loadout() {
      const lvl = levelOf(save.xp).level
      const detail = id => { const w = weapon(id), bar = (label, v) => [el('b', label), el('span', Object.assign(el('i'), { style: `width:${Math.round(Math.min(1, Math.max(0.06, v)) * 100)}%` }))]
        return el('div.bw-note', el('b', `${w.name} · ${CLASSES[w.cls]}`), el('div', w.text), el('div.bw-stats', ...bar('Damage', w.dmg * w.pellets / 110), ...bar('Fire rate', w.rpm / 1100), ...bar('Range', w.shell ? 0.6 : w.range / 90), ...bar('Control', 1 - w.kick / 0.07), ...bar('Handling', (w.move - 0.8) / 0.32), ...bar('Magazine', w.mag / 80))) }
      const list = (title, filter, key) => el('div.bw-list', el('h3', title), ...Object.keys(CLASSES).flatMap(c => WEAPONS.filter(w => w.cls === c && filter(w)).map(w => { const open = unlocked(w, save.xp); const b = btn(w.name, open ? `${CLASSES[w.cls]} · ${w.text}` : `Unlocks at rank ${w.level}`, () => { save[key] = w.id; app.commit(); api.loadout() }, save[key] === w.id); b.disabled = !open; return b })))
      show('Loadout', { back: () => api.title() },
        el('div.bw-note', `Rank ${lvl}. You carry one main gun, one sidearm or launcher, a knife and two grenades. ${WEAPONS.filter(w => unlocked(w, save.xp)).length} of ${WEAPONS.length} guns unlocked; the rest come with rank. In Deadwake you start with a pistol and buy guns off the wall.`),
        el('div.bw-cols', el('div.bw-list', list('Main gun', isPrimary, 'primary')), el('div.bw-list', detail(save.primary), detail(save.secondary), list('Sidearm or launcher', w => !isPrimary(w), 'secondary'))))
    },

    options() {
      const o = save.opts
      const redo = () => { app.commit(); api.options() }
      show('Options', { back: () => api.title() },
        pick('Aim speed', [0.5, 0.75, 1, 1.3, 1.7], o.sens, v => { o.sens = v; redo() }, v => ({ 0.5: 'Slow', 0.75: 'Calm', 1: 'Normal', 1.3: 'Quick', 1.7: 'Fast' })[v]),
        pick('Look up and down', [false, true], o.invert, v => { o.invert = v; redo() }, v => v ? 'Inverted' : 'Normal'),
        pick('Auto shoot on touchscreens', [true, false], o.auto, v => { o.auto = v; redo() }, v => v ? 'On' : 'Off'),
        pick('Aim help on touch and controller', [true, false], o.assist, v => { o.assist = v; redo() }, v => v ? 'On' : 'Off'),
        pick('Blood', [true, false], o.blood, v => { o.blood = v; redo() }, v => v ? 'On' : 'Off'),
        el('div.bw-note', 'Auto fire shoots for you when your sights rest on an enemy, so one thumb can move and the other can aim. Aim help slows your sights near a target and is strongest on Fun; it fades out by Brutal. Difficulty, sound and picture quality are on the pause screen.'))
    },

    help() {
      const touch = app.device() === 'touch'
      show('How to play', { back: () => api.title() },
        el('div.bw-note', touch ? 'Left thumb moves; push all the way forward to sprint. Drag anywhere on the right to aim. With auto shoot on, rest your sights on an enemy and the gun fires; with it off, hold FIRE, which also aims while you drag it. AIM looks down the sights for steadier, longer shots. The knife comes out by itself when an enemy is within arm\'s reach, and the gun reloads when it is empty, or when you tap the ammo count. Auto shoot and aim help can be switched in Options or on the pause screen.' : 'W A S D to move, Shift to sprint, Space to jump. Click the picture once to take the mouse, then move it to aim. Left click fires, right click aims down the sights. R reloads, Q swaps guns, G throws a grenade, V or F uses the knife, E buys in Deadwake. Arrow keys also turn, and J fires, if you have no mouse.'),
        el('div.bw-note', 'Health comes back after a few seconds out of the fight. Aiming down the sights tightens your shots; running and jumping loosen them. Head shots hurt more. Three kills without falling gives your squad a recon sweep that shows enemies on the map.'),
        el('div.bw-note', 'Capture the Flag: touch their flag to lift it, and carry it to your own. Your flag has to be home to score. Touch your dropped flag to send it back.'),
        el('div.bw-note', 'Deadwake: every hit and kill pays. Spend it at gun boards on the walls, the supply crate for a random gun, perk machines, and the overclock bench that doubles a gun\'s damage. The dead drop bonuses now and then. If you fall, a squad mate can lift you.'))
    },

    /** The campaign's mission list. */
    story() {
      const done = Math.min(save.story.done, MISSIONS.length), next = Math.min(done, MISSIONS.length - 1)
      app.preview(MISSIONS[next].map, MISSIONS[next].mode)
      const kind = ms => ms.mode === 'zom' ? `Hold out for ${ms.goalWave} waves` : ms.mode === 'ctf' ? (ms.limit === 1 ? 'Capture once' : `Capture ${ms.limit} times`) : `First to ${ms.limit}`
      show('Campaign', { back: () => api.title(), clear: true, right: [go(done >= MISSIONS.length ? 'Play the finale again' : done ? `Play mission ${next + 1}` : 'Start the campaign', () => api.brief(next))] },
        el('div.bw-note', 'The Brasswake affair. A salvage crew, a rival company and a brass casing that should have stayed under water. Finish a mission to open the next. Stars are for the difficulty you win on.'),
        el('div.bw-story', ...MISSIONS.map((ms, i) => {
          const b = btn('', '', () => api.brief(i), i === next); b.append(el('i', String(i + 1)), el('span', ms.name), el('em', i < done ? stars(save.story.stars[ms.id] || 1) : ''), el('small', i <= done ? `${maps().find(x => x.id === ms.map).name} · ${kind(ms)}` : 'Locked'))
          b.disabled = i > done; return b
        })))
    },
    /** The briefing before a mission. */
    brief(i) {
      const ms = MISSIONS[i]
      app.preview(ms.map, ms.mode)
      show(`${i + 1}. ${ms.name}`, { back: () => api.story(), clear: true, right: [go('Start mission', () => app.start(app.mission(i)))] },
        el('div.bw-note', ms.place),
        el('div.bw-lines', ...ms.brief.map(([who, text]) => { const d = el('div', el('b', CAST[who].name), text); d.style.borderLeftColor = CAST[who].color; d.firstChild.style.color = CAST[who].color; return d })))
    },

    /** r: { title, sub, cls, rows: [{ name, k, d, score, cls }], xp, unlocks: [names], again(), setup(), stars, note } */
    results(r) {
      const l = levelOf(save.xp)
      show(r.title, { clear: false, right: [r.next ? go('Next mission', r.next) : go(r.story ? 'Try again' : 'Play again', r.again)] },
        r.note ? el('div.bw-note', r.note) : null,
        el('div.bw-note', r.sub),
        el('div.bw-table', el('span.h', 'Soldier'), el('span.h', r.zom ? 'Kills' : 'K'), el('span.h', r.zom ? 'Falls' : 'D'), el('span.h', 'Score'), ...r.rows.flatMap(x => [el('span.' + x.cls, x.name), el('span.' + x.cls, String(x.k)), el('span.' + x.cls, String(x.d)), el('span.' + x.cls, String(x.score))])),
        el('div.bw-rank', el('b', `+${r.xp} XP · Rank ${l.level}`), el('span', Object.assign(el('i'), { style: `width:${Math.round(l.into / l.need * 100)}%` }))),
        r.unlocks.length ? el('div.bw-note', `Unlocked: ${r.unlocks.join(', ')}. Pick it in Loadout.`) : null,
        r.stars ? el('div.bw-note', `${stars(r.stars)} on this map.`) : null,
        el('div.bw-row', r.story ? btn('Missions', '', () => api.story()) : btn('Change map or mode', '', r.setup), r.next ? btn('Play it again', '', r.again) : null, btn('Loadout', '', () => api.loadout()), btn('Menu', '', () => api.title())))
    },
  }
  return api
}
