// In-game menus: hub, career, quick race, garage, event briefing and results.
import { CITY, CARS, PAINTS, GLOWS, UPGRADES, UPGRADE_COST, ITEMS, TRACKS, CREWS, EVENTS, DIFFICULTIES, carStats } from './data.js';
import { fmtTime, hex } from './core.js';

const targetOf = (e, d) => Math.round(((e.target || 0) * d.mix(DIFFICULTIES).targetScale) / 100) * 100;
const TYPE = { circuit: 'Circuit race', duel: 'Boss duel', drift: 'Drift challenge', pursuit: 'Police escape', knockout: 'Knockout' };
const trackName = id => TRACKS.find(t => t.id === id).name;
const css = n => '#' + n.toString(16).padStart(6, '0');

export function newSave() {
  return { cash: 0, car: 'kestrel', owned: { kestrel: true }, up: {}, paint: {}, glow: {}, done: {}, best: {}, races: 0, wins: 0 };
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
  return save;
}
export const ownedStats = save => carStats(save.car, save.up[save.car]);
export const paintOf = (save, id) => hex(PAINTS[save.paint[id] ?? Math.max(0, CARS.findIndex(c => c.id === id))]);
export const glowOf = (save, id) => hex(GLOWS[save.glow[id] ?? 0]);
export const isOpen = (save, i) => i === 0 || !!save.done[EVENTS[i - 1].id] || !!save.done[EVENTS[i].id];

// Pays out a finished race and records progress. Returns the money earned.
export function settle(save, event, result, difficulty) {
  let pay = 0;
  save.races++;
  if (result.win) {
    save.wins++;
    pay = event.cash * (save.done[event.id] ? 0.4 : 1);
    if (!event.quick) save.done[event.id] = Math.max(save.done[event.id] || 0, difficulty.level + 1);
  } else pay = event.cash * (result.reason === 'Finished' ? 0.2 : 0.1);
  pay += Math.min(3000, result.score * 0.12) + Math.min(3000, result.style * 0.25);
  pay = Math.round((pay * difficulty.reward) / 50) * 50;
  save.cash += pay;
  if (isFinite(result.bestLap) && !(save.best[event.track] <= result.bestLap)) save.best[event.track] = +result.bestLap.toFixed(3);
  return pay;
}

// app: { ui, save(), commit(), start(event), exit(), preview(carId), click(name), difficulty }
export function createScreens(app) {
  let box = null, quickItems = true;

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

  function hub() {
    app.preview(app.save().car);
    const s = app.save(), next = EVENTS.findIndex(e => !s.done[e.id]);
    show([
      `<h1>NEON APEX</h1><p>Racing around ${CITY} · ${app.difficulty.label.toUpperCase()} · ${money()}</p>`,
      next >= 0 && { label: 'Race next: ' + EVENTS[next].name, sub: `${TYPE[EVENTS[next].type]} · ${trackName(EVENTS[next].track)}`, cls: 'go', run: () => brief(EVENTS[next], hub) },
      { grid: [
        { label: 'Career', sub: `${Object.keys(s.done).length} of ${EVENTS.length} events won`, run: career },
        { label: 'Quick race', sub: 'Any track, five rivals', run: quick },
        { label: 'Garage', sub: ownedStats(s).name, run: () => garage(s.car) },
        { label: 'Leave to arcade menu', run: () => app.exit() }
      ] }
    ]);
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
    const crew = CREWS.find(c => c.id === e.crew);
    const goal = e.type === 'knockout' ? `Six cars. Every ${app.difficulty.mix(DIFFICULTIES).knockout} seconds the one running last is out. Be the only one left.`
      : e.type === 'drift' ? `Bank ${targetOf(e, app.difficulty).toLocaleString('en')} drift points in ${e.laps} lap. Hold Drift while turning. Hitting a wall loses the current chain.`
      : e.type === 'pursuit' ? 'Get clear of the police. Keep moving and do not let them ram you to a stop.'
      : e.type === 'duel' ? `One on one, ${e.laps} laps. Win it.`
      : `${e.laps} laps. ${app.difficulty.id === 'fun' ? 'Finish in the top three.' : 'Only first place counts.'}`;
    show([
      `<h1>${e.name}</h1><p>${TYPE[e.type]} · ${trackName(e.track)}</p>`,
      crew && !e.quick && `<h2 style="--c:${css(crew.color)}">${e.type === 'duel' ? crew.boss : crew.name}</h2><p>“${crew.intro}”</p>`,
      `<p>${goal}</p>`,
      (e.type === 'circuit' || e.type === 'knockout') && e.items !== false && `<p>Drive through the floating crystals for one item, then press Item. ${Object.values(ITEMS).map(i => `${i.name}: ${i.hint}`).join('. ')}.</p>`,
      '<p>Tap Nitro as GO appears for a flying start. Hold a drift for a turbo. Ram cars while boosting to take them out.</p>',
      { label: 'Start', cls: 'go', run: () => app.start(e) }
    ], back);
  }

  function quick() {
    const s = app.save();
    show(['<h1>QUICK RACE</h1>',
      { label: 'Items: ' + (quickItems ? 'On' : 'Off'), key: 'items', sub: quickItems ? 'Pickups on the road' : 'Pure racing', run: () => { quickItems = !quickItems; quick(); } },
      ...TRACKS.map(t => {
      const done = Object.keys(s.done).length, level = done >= 8 ? 2 : done >= 4 ? 1 : 0;
      return { label: t.name, sub: s.best[t.id] ? 'Best lap ' + fmtTime(s.best[t.id]) : 'No lap time yet',
        run: () => app.start({ id: 'q-' + t.id, quick: true, items: quickItems, type: 'circuit', track: t.id, laps: 2, level, cash: 1500 + level * 1000, name: t.name }) };
    })], hub);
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
      owned && '<p>Underglow</p>',
      owned && { row: GLOWS.map((c, i) => ({ label: '', key: 'g' + i, color: c, cls: (s.glow[id] ?? 0) === i ? 'on' : '', run: () => { s.glow[id] = i; again(); } })) }
    ], hub);
  }

  function results(event, result, pay, retry) {
    const next = EVENTS[EVENTS.findIndex(e => e.id === event.id) + 1];
    const title = result.win ? (result.reason === 'Escaped' ? 'ESCAPED' : 'YOU WIN') : result.reason === 'Busted' ? 'BUSTED' : 'NOT THIS TIME';
    show([
      `<h1>${title}</h1><p>${event.name}</p>`,
      `<p>${event.type === 'drift' ? `Drift score ${result.score.toLocaleString('en')} of ${targetOf(event, app.difficulty).toLocaleString('en')}` : event.type === 'pursuit' ? `Time ${fmtTime(result.time)}` : event.type === 'knockout' ? `Lasted ${fmtTime(result.time)}` : `Place ${result.place} · Time ${fmtTime(result.time)}`}</p>`,
      result.style > 0 && `<p>Style ${result.style.toLocaleString('en')}${result.takedowns ? ` · ${result.takedowns} takedown${result.takedowns > 1 ? 's' : ''}` : ''}</p>`,
      `<p class="na-cash">+$${pay.toLocaleString('en')}</p>`,
      result.win && !event.quick && next && { label: 'Next: ' + next.name, cls: 'go', run: () => brief(next, hub) },
      result.win && !event.quick && !next && `<h2>The Apex is yours. ${CITY} knows your name.</h2>`,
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
