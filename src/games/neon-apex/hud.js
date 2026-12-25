// Race overlay: text that only touches the DOM when it changes, and a small map redrawn a few times a second.
import { fmtTime } from './core.js';
import { position } from './race.js';
import { ITEMS } from './data.js';

export function createHud(root) {
  const el = document.createElement('div');
  el.className = 'na-hud';
  el.innerHTML = `
    <div class="na-tl"><div class="na-big" data-k="pos"></div><div data-k="lap"></div><div class="na-bar na-integ" data-k="integWrap"><i data-k="integ"></i></div></div>
    <div class="na-tr"><div class="na-mid" data-k="time"></div><div data-k="best"></div><canvas width="200" height="150" data-k="map"></canvas></div>
    <div class="na-br"><div class="na-speed"><span data-k="speed"></span><small>km/h</small></div><div class="na-bar"><i data-k="nitro"></i></div></div>
    <div class="na-item" data-k="item"><b data-k="itemName"></b><small data-k="itemHint"></small></div>
    <div class="na-drift" data-k="drift"></div>
    <div class="na-msg" data-k="msg"></div>
    <div class="na-radio" data-k="radio"><b data-k="radioName"></b><span data-k="radioText"></span></div>
    <div class="na-lamps" data-k="lamps"><i></i><i></i><i></i></div>`;
  root.appendChild(el);
  const n = {};
  el.querySelectorAll('[data-k]').forEach(e => (n[e.dataset.k] = e));
  const last = {};
  const text = (k, v) => { if (last[k] !== v) { last[k] = v; n[k].textContent = v; } };
  const width = (k, v) => { const w = Math.round(v * 100); if (last[k] !== w) { last[k] = w; n[k].style.transform = `scaleX(${w / 100})`; } };
  const map = n.map.getContext('2d');
  let path = null, toMap = null, msgT = 0, tick = 0, radioT = 0;

  function setTrack(track) {
    const xs = track.pts.map(p => p.x), zs = track.pts.map(p => p.z);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const k = Math.min(180 / (maxX - minX), 130 / (maxZ - minZ));
    // Looking down with +z up, x is mirrored.
    toMap = (x, z) => [100 - (x - (minX + maxX) / 2) * k, 75 - (z - (minZ + maxZ) / 2) * k];
    path = new Path2D();
    track.pts.forEach((p, i) => { const [a, b] = toMap(p.x, p.z); if (i) path.lineTo(a, b); else path.moveTo(a, b); });
    path.closePath();
  }

  return {
    setTrack(track) { setTrack(track); msgT = 0; text('msg', ''); radioT = 0; n.radio.className = 'na-radio'; last.low = false; n.pos.style.color = ''; },
    radio(name, line, color) {
      radioT = 2.8; text('radioName', name); text('radioText', line);
      n.radio.style.setProperty('--c', '#' + color.toString(16).padStart(6, '0'));
      n.radio.className = 'na-radio on';
    },
    show(v) { el.style.display = v ? '' : 'none'; },
    message(s, secs = 1.6) { msgT = secs; text('msg', s); },
    update(race, dt, itemKey) {
      const p = race.player;
      if (msgT > 0 && (msgT -= dt) <= 0) text('msg', '');
      const held = p.item ? ITEMS[p.item] : null;
      const itemClass = held ? 'na-item on' : 'na-item';
      if (last.itemClass !== itemClass) { last.itemClass = itemClass; n.item.className = itemClass; }
      text('itemName', held ? held.name : '');
      text('itemHint', held ? held.hint + (itemKey ? ` · ${itemKey}` : '') : '');
      if (radioT > 0 && (radioT -= dt) <= 0) n.radio.className = 'na-radio';
      // Start lamps: one red per second of the countdown, then all green.
      const lit = race.time > 0.8 ? -1 : race.time >= 0 ? 4 : Math.max(0, Math.min(3, Math.floor(race.time + 4)));
      if (last.lit !== lit) {
        last.lit = lit; n.lamps.className = lit < 0 ? 'na-lamps' : 'na-lamps on';
        [...n.lamps.children].forEach((l, i) => (l.className = lit === 4 ? 'green' : i < lit ? 'red' : ''));
      }
      text('speed', String(Math.round(Math.abs(p.speed) * 3.6)));
      width('nitro', p.nitro);
      text('time', fmtTime(Math.max(0, race.time)));
      text('best', race.bestLap < Infinity ? 'Best ' + fmtTime(race.bestLap) : '');
      const laps = Math.ceil(race.laps);
      text('lap', race.type === 'knockout' ? `Last place out in ${Math.max(0, Math.ceil(race.knockIn))}s` : race.type === 'pursuit' ? `Escape ${Math.max(0, Math.ceil((race.laps * race.track.length - p.prog) / 100) / 10).toFixed(1)} km` : `Lap ${Math.min(laps, Math.max(1, Math.floor(p.prog / race.track.length) + 1))}/${laps}`);
      if (race.type === 'drift') text('pos', `${race.drift.score.toLocaleString('en')} / ${race.target.toLocaleString('en')}`);
      else if (race.type === 'pursuit') text('pos', 'HEAT ' + '★'.repeat(race.heat) + '☆'.repeat(Math.max(0, race.heatMax - race.heat)));
      else if (race.type === 'trap') text('pos', `${race.trapScore.toLocaleString('en')} / ${race.target.toLocaleString('en')}`);
      else if (race.type === 'dash') { text('pos', race.clock.toFixed(1) + ' s'); const low = race.clock < 6 && race.time > 0; if (last.low !== low) { last.low = low; n.pos.style.color = low ? '#ff5a5a' : ''; } }
      else if (race.type === 'trial') text('pos', race.ghostTime ? 'Ghost ' + fmtTime(race.ghostTime) : 'Set a lap');
      else text('pos', `${position(race)} / ${race.rivals.length + 1}`);
      const integ = race.type === 'pursuit';
      if (last.integOn !== integ) { last.integOn = integ; n.integWrap.style.display = integ ? '' : 'none'; }
      if (integ) width('integ', race.integrity);
      text('drift', race.drift.chain > 40 ? `DRIFT ${Math.round(race.drift.chain)} × ${race.drift.mult.toFixed(1)}${p.turboTier ? (p.turboTier > 1 ? '  ▲▲ TURBO' : '  ▲ TURBO') : ''}` : '');
      if (path && tick++ % 4 === 0) {
        map.clearRect(0, 0, 200, 150);
        map.lineWidth = 5; map.strokeStyle = 'rgba(160,200,255,.55)'; map.stroke(path);
        for (const c of race.cars) {
          if (c.kind === 'traffic') continue;
          const [a, b] = toMap(c.x, c.z);
          map.fillStyle = c === p ? '#fff' : c.kind === 'cop' || c.kind === 'block' ? '#4a7bff' : '#ff2a6d';
          map.beginPath(); map.arc(a, b, c === p ? 6 : 4.5, 0, 7); map.fill();
        }
      }
    },
    destroy() { el.remove(); }
  };
}
