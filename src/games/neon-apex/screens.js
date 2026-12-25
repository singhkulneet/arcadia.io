// In-game menus: hub, career, quick race, garage, event briefing and results.
import { CITY, CARS, PAINTS, GLOWS, UPGRADES, UPGRADE_COST, ITEMS, TRACKS, CREWS, EVENTS, DIFFICULTIES, DRIVERS, ROSTER, RANKS, FLAMES, rankOf, carStats } from './data.js';
import { fmtTime, hex, rng } from './core.js';
import { PEOPLE, SCENES, CUPS, score } from './story.js';
import { GHOST_MAX } from './ghost.js';

const ordinal = n => n + (['st', 'nd', 'rd'][n - 1] || 'th');
const targetOf = (e, d) => Math.round(((e.target || 0) * d.mix(DIFFICULTIES).targetScale) / 100) * 100;
const TYPE = { trial: 'Time trial', circuit: 'Circuit race', duel: 'Boss duel', drift: 'Drift challenge', pursuit: 'Police escape', knockout: 'Knockout', trap: 'Speed trap', dash: 'Checkpoint dash' };
const trackName = id => TRACKS.find(t => t.id === id).name;
const css = n => '#' + n.toString(16).padStart(6, '0');

export function newSave() {
  return { cash: 0, car: 'kestrel', owned: { kestrel: true }, up: {}, paint: {}, glow: {}, done: {}, best: {}, races: 0, wins: 0, seen: {}, cups: {}, ghost: {}, rep: 0, vs: {}, flame: 0 };
}
// A save can arrive from an imported file or another device, and parts of it are shown in menu HTML.
// Keep only known ids and numbers in range, so nothing in a save can ever be read as markup.
export function cleanSave(save) {
  const num = (v, lo, hi, or) => typeof v === 'number' && v >= lo && v <= hi ? v : or;
  const pick = (from, keys, f) => Object.fromEntries(keys.map(k => [k, f(from && Object.hasOwn(from, k) ? from[k] : undefined)]).filter(([, v]) => v !== undefined));
  const cars = CARS.map(c => c.id);
  save.cash = Math.floor(num(save.cash, 0, 1e12, 0));
  save.owned = { ...pick(save.owned, cars, v => v === true || undefined), kestrel: true };
  if (!cars.includes(save.car) || !save.owned[save.car]) save.car = 'kestrel';
  save.up = pick(save.up, cars, u => u ? pick(u, UPGRADES.map(x => x.id), v => Number.isInteger(v) ? num(v, 0, 3) : undefined) : undefined);
  const index = list => v => Number.isInteger(v) ? num(v, 0, list.length - 1) : undefined;
  save.paint = pick(save.paint, cars, index(PAINTS));
  save.glow = pick(save.glow, cars, index(GLOWS));
  save.done = pick(save.done, EVENTS.map(e => e.id), v => Number.isInteger(v) ? num(v, 1, 3) : undefined);
  save.wins = Math.floor(num(save.wins, 0, 1e9, Object.keys(save.done).length));
  save.races = Math.floor(num(save.races, 0, 1e9, save.wins));
  save.best = pick(save.best, TRACKS.map(t => t.id), v => num(v, 0, 1e6));
  save.seen = pick(save.seen, Object.keys(SCENES), v => v === true || undefined);
  save.cups = pick(save.cups, CUPS.map(c => c.id), v => Number.isInteger(v) ? num(v, 1, 6) : undefined);
  save.ghost = pick(save.ghost, TRACKS.map(t => t.id), g => g && num(g.t, 1, 1e4) !== undefined && Array.isArray(g.d) && g.d.length <= GHOST_MAX && g.d.length % 4 === 0 && g.d.every(Number.isFinite) ? g : undefined);
  save.rep = Math.floor(num(save.rep, 0, 1e9, 0));
  const tally = v => Number.isInteger(v) ? num(v, 0, 1e6, 0) : 0;
  save.vs = pick(save.vs, DRIVERS, v => Array.isArray(v) ? [tally(v[0]), tally(v[1])] : undefined);
  save.flame = Number.isInteger(save.flame) && save.flame >= 0 && save.flame <= rankOf(save.rep) ? save.flame : 0;
  return save;
}
// The regular who has finished ahead of you most often, once it is a habit. Beating them pays a bonus.
export function nemesisOf(save) {
  let name = null, worst = 1;
  for (const d of DRIVERS) { const v = save.vs[d]; if (v && v[1] - v[0] > worst) { worst = v[1] - v[0]; name = d; } }
  return name;
}
export const flameOf = save => hex(FLAMES[save.flame] ?? FLAMES[0]);
export const ownedStats = save => carStats(save.car, save.up[save.car]);
export const paintOf = (save, id) => hex(PAINTS[save.paint[id] ?? Math.max(0, CARS.findIndex(c => c.id === id))]);
export const glowOf = (save, id) => hex(GLOWS[save.glow[id] ?? 0]);
export const isOpen = (save, i) => i === 0 || !!save.done[EVENTS[i - 1].id] || !!save.done[EVENTS[i].id];

// Pays out a finished race and records progress. Returns the money earned.
export function settle(save, event, result, difficulty) {
  let pay = 0;
  save.races++;
  // A time trial is practice: it pays a little for turning up and is not a win.
  if (event.type === 'trial') {
    pay = event.cash;
  } else if (result.win) {
    save.wins++;
    pay = event.cash * (save.done[event.id] ? 0.4 : 1);
    if (!event.quick) save.done[event.id] = Math.max(save.done[event.id] || 0, difficulty.level + 1);
  } else pay = event.cash * (result.reason === 'Finished' ? 0.2 : 0.1);
  pay += Math.min(3000, result.score * 0.12) + Math.min(3000, result.style * 0.25);
  // Head-to-head with each regular in the field, and the grudge bonus for finishing ahead of your nemesis.
  const table = result.table || [], mine = table.findIndex(r => r.name === 'You'), grudge = nemesisOf(save);
  result.grudge = null;
  table.forEach((r, i) => {
    if (!ROSTER[r.name] || mine < 0) return;
    const v = save.vs[r.name] || (save.vs[r.name] = [0, 0]);
    v[i > mine ? 0 : 1]++;
    if (r.name === grudge && i > mine) { result.grudge = r.name; pay += 600; }
  });
  pay = Math.round((pay * difficulty.reward) / 50) * 50;
  save.cash += pay;
  if (event.type !== 'trial') {
    const before = rankOf(save.rep || 0);
    result.rep = Math.round(((result.win ? 120 + 60 * (event.level || 0) : 30) + Math.min(400, (result.style || 0) * 0.08) + Math.min(300, (result.score || 0) * 0.015) + (result.grudge ? 80 : 0)) * difficulty.reward);
    save.rep = (save.rep || 0) + result.rep;
    result.rank = rankOf(save.rep) > before ? RANKS[rankOf(save.rep)].name : null;
  }
  if (isFinite(result.bestLap) && !(save.best[event.track] <= result.bestLap)) save.best[event.track] = +result.bestLap.toFixed(3);
  return pay;
}

// app: { ui, save(), commit(), start(event), exit(), preview(carId), click(name), difficulty }
export function createScreens(app) {
  let box = null, quickItems = true, quickMode = 0;
  const MODES = [['circuit', 'Circuit', 'Five rivals, two laps'], ['trap', 'Speed trap', 'Total speed through four cameras'], ['dash', 'Checkpoint dash', 'Beat the clock through traffic']];

  function clear() { if (box) box.remove(); box = null; }

  // items are strings (HTML), or {h} headings, or {row:[buttons]}, buttons: {label, sub, run, cls, off, color}
  function show(items, back) {
    const keep = box ? box.scrollTop : 0, focusKey = box && box.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    clear();
    box = document.createElement('div');
    box.className = 'na-screen hit';
    const button = b => {
      const e = document.createElement('button');
      e.type = 'button'; e.className = 'hit ' + (b.cls || '');
      e.dataset.key = b.key || b.label;
      e.innerHTML = b.label + (b.sub ? `<small>${b.sub}</small>` : '');
      if (b.color != null) { e.className += ' swatch'; e.style.background = css(b.color); e.setAttribute('aria-label', 'Colour'); }
      e.disabled = !!b.off;
      e.onclick = () => { app.click(back === b.run ? 'back' : 'click'); b.run(); };
      return e;
    };
    for (const it of items) {
      if (!it) continue;
      let e;
      if (typeof it === 'string') { e = document.createElement('div'); e.innerHTML = it; }
      else if (it.row || it.grid) { e = document.createElement('div'); e.className = it.row ? 'na-row' : 'na-grid'; (it.row || it.grid).filter(Boolean).forEach(b => e.appendChild(button(b))); }
      else e = button(it);
      box.appendChild(e);
    }
    if (back) box.appendChild(button({ label: 'Back', run: back }));
    app.ui.appendChild(box);
    const target = (focusKey && box.querySelector(`[data-key="${CSS.escape(focusKey)}"]:not(:disabled)`)) || box.querySelector('button.go:not(:disabled)') || box.querySelector('button:not(:disabled)');
    target?.focus({ preventScroll: true });
    box.scrollTop = focusKey ? keep : 0;
  }

  const money = () => `<span class="na-cash">$${app.save().cash.toLocaleString('en')}</span>`;

  const helmet = c => `<svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true"><path d="M6 34C6 16 16 6 30 6s21 11 21 25v13H22c-9 0-16-3-16-10z" fill="${css(c)}"/><path d="M24 22h27v12H30c-5 0-8-7-6-12z" fill="#0b0f1f"/><path d="M28 25h20" stroke="#bfefff" stroke-width="2" opacity=".7"/></svg>`;

  // Plays a scene one line at a time, once per save, then carries on.
  function scene(id, then) {
    const lines = SCENES[id];
    if (!lines || app.save().seen[id]) { then(); return; }
    const done = () => { app.save().seen[id] = true; app.commit(); then(); };
    const line = i => {
      const [who, text] = lines[i], p = PEOPLE[who];
      show([
        `<div class="na-scene">${helmet(p.color)}<div><h2 style="--c:${css(p.color)}">${p.name} <small>${p.role}</small></h2><p class="na-say">${text}</p></div></div>`,
        { label: i < lines.length - 1 ? 'Next' : 'Continue', key: 'next', cls: 'go', run: () => (i < lines.length - 1 ? line(i + 1) : done()) },
        i < lines.length - 1 && { label: 'Skip scene', key: 'skip', run: done }
      ]);
    };
    line(0);
  }

  // ---- Cups: three races, one points table ----
  let cup = null;
  function cups() {
    const s = app.save();
    show(['<h1>CUPS</h1><p>Three races, two laps each. Points for every place.</p>', ...CUPS.map((c, i) => {
      const open = i === 0 || s.cups[CUPS[i - 1].id] <= 3 || !!s.cups[c.id];
      return { label: c.name, key: c.id, off: !open, sub: !open ? `Finish top three in the ${CUPS[i - 1].name}` : `${c.tracks.map(trackName).join(', ')}${s.cups[c.id] ? ` · best: ${ordinal(s.cups[c.id])}` : ''}`,
        run: () => { const r = rng(1 + Math.floor(Math.random() * 1e6)); cup = { def: c, i: 0, table: {}, field: DRIVERS.slice().sort(() => r() - 0.5).slice(0, 5) }; cupRace(); } };
    })], hub);
  }
  function cupRace() {
    const c = cup.def, track = c.tracks[cup.i];
    app.start({ id: `cup-${c.id}-${cup.i}`, quick: true, cup: true, type: 'circuit', track, laps: 2, level: c.level, cash: 1000 + c.level * 800, field: cup.field, name: `${c.name} ${cup.i + 1}/3` });
  }
  function cupTable(event, result, pay) {
    // Scored once per finished race, however often this screen is drawn.
    const table = score(cup.table, result.order), last = cup.i === cup.def.tracks.length - 1;
    const place = table.findIndex(([n]) => n === 'You') + 1;
    let prize = 0;
    if (last) {
      const s = app.save();
      if (place <= 3) prize = Math.round(cup.def.prize * [1, 0.5, 0.25][place - 1] * app.difficulty.reward / 50) * 50;
      s.cash += prize; s.cups[cup.def.id] = Math.min(s.cups[cup.def.id] || 9, place);
      app.commit();
    }
    const view = () => show([
      `<h1>${last ? (place === 1 ? 'CUP WON' : `CUP: ${ordinal(place).toUpperCase()}`) : `AFTER RACE ${cup.i + 1}`}</h1><p>${cup.def.name} · you finished ${ordinal(result.place)}</p>`,
      `<table class="na-table">${table.map(([n, pts], i) => `<tr class="${n === 'You' ? 'me' : ''}"><td>${i + 1}</td><td>${n}</td><td>${pts}</td></tr>`).join('')}</table>`,
      `<p class="na-cash">+$${(pay + prize).toLocaleString('en')}</p>`,
      last ? { label: 'Home', cls: 'go', run: () => { cup = null; hub(); } }
        : { label: `Next: ${trackName(cup.def.tracks[cup.i + 1])}`, cls: 'go', run: () => { cup.i++; cupRace(); } },
      !last && { label: 'Leave the cup', run: () => { cup = null; hub(); } }
    ]);
    view();
  }

  // ---- Time trial ----
  function trials() {
    const s = app.save();
    show(['<h1>TIME TRIAL</h1><p>Three laps alone. Your best lap comes back as a ghost to chase.</p>', ...TRACKS.map(t => ({
      label: t.name, key: t.id, sub: s.ghost[t.id] ? 'Ghost ' + fmtTime(s.ghost[t.id].t) : 'No ghost yet',
      run: () => app.start({ id: 'tt-' + t.id, quick: true, type: 'trial', track: t.id, laps: 3, level: 1, cash: 500, name: t.name })
    }))], hub);
  }

  function hub() {
    app.preview(app.save().car);
    const s = app.save(), next = EVENTS.findIndex(e => !s.done[e.id]);
    show([
      `<h1>NEON APEX</h1><p>${CITY} · ${app.difficulty.label.toUpperCase()} · ${RANKS[rankOf(s.rep)].name} · ${money()}</p>`,
      next >= 0 && { label: 'Race next: ' + EVENTS[next].name, sub: `${TYPE[EVENTS[next].type]} · ${trackName(EVENTS[next].track)}`, cls: 'go', run: () => brief(EVENTS[next], hub) },
      { grid: [
        { label: 'Career', sub: `${Object.keys(s.done).length} of ${EVENTS.length} events won`, run: career },
        { label: 'Quick race', sub: 'Race, speed trap or dash', run: quick },
        { label: 'Cups', sub: 'Three races, one table', run: cups },
        { label: 'Time trial', sub: 'Race your own ghost', run: trials },
        { label: 'Garage', sub: ownedStats(s).name, run: () => garage(s.car) },
        { label: 'Rivals', sub: nemesisOf(s) ? `Grudge: ${nemesisOf(s)}` : 'Who you race', run: rivals },
        { label: 'Exit to arcade', run: () => app.exit() }
      ] }
    ]);
  }

  // The ten regulars: how each drives, and your record against them.
  function rivals() {
    const s = app.save(), grudge = nemesisOf(s), next = RANKS[rankOf(s.rep) + 1];
    show([
      '<h1>RIVALS</h1>',
      `<p>Reputation ${s.rep.toLocaleString('en')} · ${RANKS[rankOf(s.rep)].name}${next ? ` · ${next.name} at ${next.at.toLocaleString('en')}` : ''}</p>`,
      `<p>${grudge ? `${grudge} keeps finishing ahead of you. Beat them in any race for a grudge bonus.` : 'Finish behind the same driver often enough and it becomes a grudge, with a bonus for settling it.'}</p>`,
      ...DRIVERS.map(d => {
        const r = ROSTER[d], v = s.vs[d] || [0, 0];
        return `<div class="na-rival${d === grudge ? ' grudge' : ''}"><i style="background:${css(r.paint)}"></i><div><b>${d}</b> · ${r.style}${d === grudge ? ' · GRUDGE' : ''}<small>${r.bio}</small></div><span>${v[0]}–${v[1]}</span></div>`;
      })
    ], hub);
  }

  function career() {
    const s = app.save(), items = ['<h1>CAREER</h1>'];
    for (const crew of CREWS) {
      items.push(`<h2 style="--c:${css(crew.color)}">${crew.name} · ${crew.boss}</h2>`);
      EVENTS.forEach((e, i) => {
        if (e.crew !== crew.id) return;
        const done = s.done[e.id];
        items.push({ label: (done ? '★ '.repeat(done) : '') + e.name, key: e.id, off: !isOpen(s, i),
          sub: isOpen(s, i) ? `${TYPE[e.type]} · ${trackName(e.track)} · $${e.cash.toLocaleString('en')}` : 'Win the event above to unlock', run: () => brief(e, career) });
      });
    }
    show(items, hub);
  }

  function brief(e, back) {
    scene('pre-' + e.id, () => briefing(e, back));
  }

  function briefing(e, back) {
    const crew = CREWS.find(c => c.id === e.crew), s = app.save(), grudge = nemesisOf(s);
    const goal = e.type === 'knockout' ? `Six cars. Every ${app.difficulty.mix(DIFFICULTIES).knockout} seconds the one running last is out. Be the only one left.`
      : e.type === 'drift' ? `Bank ${targetOf(e, app.difficulty).toLocaleString('en')} drift points in ${e.laps} lap. Hold Drift while turning. Hitting a wall loses the current chain.`
      : e.type === 'pursuit' ? 'Get clear of the police. The longer it runs the more they send: more cars, then roadblocks, then spike strips. Every roadblock has a gap. Ram them while boosting to wreck them.'
      : e.type === 'duel' ? `One on one, ${e.laps} laps. Win it.`
      : e.type === 'trap' ? `Four speed cameras a lap, ${e.laps} laps. Your speed through each is added up: reach ${targetOf(e, app.difficulty).toLocaleString('en')} km/h in total. Save your nitro for the cameras.`
      : e.type === 'dash' ? `${e.laps} laps against the clock. Every checkpoint adds time. Run out and it is over, so mind the traffic.`
      : `${e.laps} laps. ${app.difficulty.id === 'fun' ? 'Finish in the top three.' : 'Only first place counts.'}`;
    show([
      `<h1>${e.name}</h1><p>${TYPE[e.type]} · ${trackName(e.track)}</p>`,
      crew && !e.quick && `<h2 style="--c:${css(crew.color)}">${e.type === 'duel' ? crew.boss : crew.name}</h2><p>“${crew.intro}”</p>`,
      `<p>${goal}</p>`,
      grudge && (e.type === 'circuit' || e.type === 'knockout') && `<p class="na-cash">Grudge: finish ahead of ${grudge} for a bonus, if they turn up.</p>`,
      { label: 'Start', cls: 'go', run: () => app.start(e) },
      { label: 'How to drive', run: () => tips(e, back) }
    ], back);
  }

  function tips(e, back) {
    show([
      '<h1>HOW TO DRIVE</h1>',
      '<p><b>Drift.</b> Hold Drift into a bend and the car follows the road; steer to tighten or widen. A long slide charges a turbo that fires when you let go. Steering hard without drifting scrubs speed.</p>',
      '<p><b>Nitro.</b> Tap it as GO appears for a flying start. It refills from drifting, jumps, near misses with traffic and sitting in the slipstream of another car.</p>',
      '<p><b>Contact.</b> Ram a car while boosting to spin it out. Walls cost speed and break a drift chain.</p>',
      `<p><b>Items.</b> In circuit and knockout races, drive through a floating crystal for one item, then press Item. ${Object.values(ITEMS).map(i => `${i.name}: ${i.hint}`).join('. ')}.</p>`,
      '<p><b>Rivals.</b> Every regular drives their own way. The Rivals screen tells you who squeezes, who brakes too late and who is saving it for the last lap.</p>'
    ], () => briefing(e, back));
  }

  function quick() {
    const s = app.save(), [type, label, what] = MODES[quickMode];
    const done = Object.keys(s.done).length, level = done >= 14 ? 3 : done >= 8 ? 2 : done >= 4 ? 1 : 0;
    show(['<h1>QUICK RACE</h1>',
      { row: [
        { label: 'Mode: ' + label, key: 'mode', sub: what, run: () => { quickMode = (quickMode + 1) % MODES.length; quick(); } },
        type === 'circuit' && { label: 'Items: ' + (quickItems ? 'On' : 'Off'), key: 'items', sub: quickItems ? 'Pickups on the road' : 'Pure racing', run: () => { quickItems = !quickItems; quick(); } }
      ] },
      ...TRACKS.map(t => ({ label: t.name, sub: s.best[t.id] ? 'Best lap ' + fmtTime(s.best[t.id]) : 'No lap time yet',
        run: () => app.start({ id: `q-${type}-${t.id}`, quick: true, items: quickItems, type, track: t.id, laps: 2, level, cash: 1500 + level * 1000, target: [1900, 2200, 2500, 2800][level], name: type === 'circuit' ? t.name : `${label}: ${t.name}` }) }))
    ], hub);
  }

  function garage(id) {
    const s = app.save(), car = CARS.find(c => c.id === id), owned = !!s.owned[id];
    app.preview(id);
    const st = carStats(id, s.up[id]);
    const bar = (label, v) => `<span>${label}</span><div class="na-bar"><i style="transform:scaleX(${Math.min(1, v).toFixed(2)})"></i></div>`;
    const up = s.up[id] || {};
    const again = () => { app.commit(); garage(id); };
    show([
      `<h1>GARAGE</h1><p>${money()}</p>`,
      { row: CARS.map(c => ({ label: c.name.split(' ')[1], key: 'car-' + c.id, cls: c.id === id ? 'on' : '', run: () => garage(c.id) })) },
      `<h2>${car.name}</h2><p>${car.blurb}</p>`,
      `<div class="na-stat">${bar('Speed', st.speed / 98)}${bar('Accel', st.accel / 34)}${bar('Handling', (st.turn * st.grip) / 26)}${bar('Nitro', st.nitro / 1.8)}</div>`,
      !owned && { label: `Buy for $${car.price.toLocaleString('en')}`, key: 'buy', cls: 'go', off: s.cash < car.price, run: () => { s.cash -= car.price; s.owned[id] = true; s.car = id; app.click('coin'); again(); } },
      owned && s.car !== id && { label: 'Drive this car', key: 'buy', cls: 'go', run: () => { s.car = id; again(); } },
      owned && { row: UPGRADES.map(u => {
        const lv = up[u.id] || 0, cost = UPGRADE_COST[lv];
        return { label: `${u.name} ${lv}/3`, key: u.id, sub: lv >= 3 ? 'Maxed' : '$' + cost.toLocaleString('en'), off: lv >= 3 || s.cash < cost,
          run: () => { s.cash -= cost; s.up[id] = { ...up, [u.id]: lv + 1 }; app.click('coin'); again(); } };
      }) },
      owned && '<p>Paint</p>',
      owned && { row: PAINTS.map((c, i) => ({ label: '', key: 'p' + i, color: c, cls: PAINTS[s.paint[id]] === c ? 'on' : '', run: () => { s.paint[id] = i; again(); } })) },
      owned && `<p>Nitro flame · ${RANKS[rankOf(s.rep)].name} (a colour for each rank)</p>`,
      owned && { row: FLAMES.map((c, i) => ({ label: '', key: 'f' + i, color: c, off: i > rankOf(s.rep), cls: s.flame === i ? 'on' : '', run: () => { s.flame = i; again(); } })) },
      owned && '<p>Underglow</p>',
      owned && { row: GLOWS.map((c, i) => ({ label: '', key: 'g' + i, color: c, cls: (s.glow[id] ?? 0) === i ? 'on' : '', run: () => { s.glow[id] = i; again(); } })) }
    ], hub);
  }

  function results(event, result, pay, retry) {
    if (event.cup && cup) { cupTable(event, result, pay); return; }
    if (result.win && !event.quick) scene('win-' + event.id, () => summary(event, result, pay, retry));
    else summary(event, result, pay, retry);
  }

  function summary(event, result, pay, retry) {
    const next = EVENTS[EVENTS.findIndex(e => e.id === event.id) + 1];
    const title = event.type === 'trial' ? 'TIME TRIAL' : result.win ? (result.reason === 'Escaped' ? 'ESCAPED' : 'YOU WIN') : result.reason === 'Busted' ? 'BUSTED' : 'NOT THIS TIME';
    show([
      `<h1>${title}</h1><p>${event.name}</p>`,
      `<p>${event.type === 'trial' ? `Three laps ${fmtTime(result.time)} · best lap ${fmtTime(result.bestLap)}` : event.type === 'drift' ? `Drift score ${result.score.toLocaleString('en')} of ${targetOf(event, app.difficulty).toLocaleString('en')}` : event.type === 'trap' ? `Total ${result.score.toLocaleString('en')} of ${targetOf(event, app.difficulty).toLocaleString('en')} km/h` : event.type === 'dash' ? (result.win ? `Home with ${result.clock.toFixed(1)} s to spare` : 'The clock ran out') : event.type === 'pursuit' ? `Time ${fmtTime(result.time)}` : event.type === 'knockout' ? `Lasted ${fmtTime(result.time)}` : `Place ${result.place} · Time ${fmtTime(result.time)}`}</p>`,
      result.table && result.table.length > 1 && event.type !== 'knockout' && `<p class="na-order">${result.table.map((r, i) => `<span class="${r.name === 'You' ? 'me' : ''}">${i + 1} ${r.name.split(' ').pop()}${i ? (r.gap !== null ? ` +${r.gap.toFixed(1)}s` : ` +${r.behind} m`) : ''}</span>`).join(' ')}</p>`,
      result.style > 0 && `<p>Style ${result.style.toLocaleString('en')}${result.takedowns ? ` · ${result.takedowns} takedown${result.takedowns > 1 ? 's' : ''}` : ''}</p>`,
      `<p class="na-cash">+$${pay.toLocaleString('en')}${result.rep ? ` · +${result.rep} rep` : ''}${result.grudge ? ` · grudge settled with ${result.grudge}` : ''}${result.rank ? ` · NEW RANK: ${result.rank.toUpperCase()}` : ''}</p>`,
      result.win && !event.quick && next && { label: 'Next: ' + next.name, cls: 'go', run: () => brief(next, hub) },
      result.win && !event.quick && !next && `<h2>The Apex is yours, and ${CITY} stays open. Every crew in town owes you a race.</h2>`,
      { label: result.win ? 'Race again' : 'Retry', cls: result.win ? '' : 'go', run: retry },
      { label: 'Garage', run: () => garage(app.save().car) },
      { label: 'Home', run: hub }
    ]);
  }

  // The shell drops focus when it starts or resumes a game, so put it back for keyboard players.
  function focus() {
    if (box && !box.contains(document.activeElement)) (box.querySelector('button.go:not(:disabled)') || box.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
  }

  return { hub, results, clear, focus };
}
