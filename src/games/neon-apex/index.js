// Neon Apex: the game module the arcade shell loads.
import { clamp, lerp, damp, wrapAngle, hex, rng, M4 } from './core.js';
import { TRACKS, EVENTS, CARS, CREWS, carStats } from './data.js';
import { buildTrack } from './track.js';
import { makeCar } from './drive.js';
import { makeRace, stepRace, resetPlayer, placeFeatures } from './race.js';
import { buildCity } from './city.js';
import { buildCar, buildWheel, wheelSpots } from './cars.js';
import { createView, themeOf } from './render.js';
import { buildPod, buildMine, buildDrone, buildBird } from './props.js';
import { createSound, SONGS } from './sound.js';
import { createHud } from './hud.js';
import { createScreens, newSave, ownedStats, paintOf, glowOf, settle, cleanSave, nemesisOf, flameOf } from './screens.js';
import { CSS } from './style.js';
import { RADIO, STYLE_RADIO, INES, PEOPLE } from './story.js';
import { position } from './race.js';
import { createRecorder, ghostAt } from './ghost.js';

const controls = {
  sets: {
    drive: {
      actions: {
        gas: { keys: ['ArrowUp', 'KeyW'], pad: ['RT'] },
        brake: { keys: ['ArrowDown', 'KeyS'], pad: ['LT'] },
        drift: { keys: ['Space'], pad: ['X', 'RB'] },
        nitro: { keys: ['ShiftLeft', 'ShiftRight', 'KeyN'], pad: ['A'] },
        item: { keys: ['KeyE', 'KeyX', 'Enter'], pad: ['B'] },
        camera: { keys: ['KeyC'], pad: ['Y'] },
        reset: { keys: ['KeyR'], pad: ['BACK'] }
      },
      axes: { steer: { neg: ['ArrowLeft', 'KeyA'], pos: ['ArrowRight', 'KeyD'], pad: 'LX' } },
      touch: {
        left: { type: 'slider', x: 'steer' },
        right: [
          { action: 'drift', label: 'Drift', size: 'l' },
          { action: 'nitro', label: 'Nitro' },
          { action: 'item', label: 'Item' },
          { action: 'brake', label: 'Brake' }
        ]
      }
    },
    menu: { ui: true }
  },
  start: 'menu'
};

function create(ctx) {
  const saved = () => cleanSave(ctx.save.data);
  const view = createView(ctx.canvas);
  view.setQuality(ctx.quality);
  const sound = createSound(ctx.audio);
  const styleEl = document.createElement('style');
  styleEl.textContent = CSS;
  const root = document.createElement('div');
  root.className = 'na-root';
  ctx.ui.append(styleEl, root);
  const hud = createHud(root);
  hud.show(false);

  let world = null;            // city meshes for the current track
  let race = null, event = null, state = 'menu';
  let time = 0, flash = 0, shake = 0, camMode = 0, menuFrame = 0, sirenNear = 0, wrongT = 0;
  const carMeshes = new Map(), particles = [], skids = [];
  let skidAt = 0, confetti = 0, trailTick = 0;
  const trails = new Map();      // at night each car's tail lights leave a short streak
  let prev = new Map();
  const cam = { eye: [0, 3, -8], look: [0, 1, 0], fov: 1.1, roll: 0, yaw: 0 };
  let showroom = null;

  // Each body has a near version (wheels drawn separately so they spin and steer) and a whole one.
  function carMesh(body, police) {
    const key = JSON.stringify(body) + (police ? 'p' : '');
    if (!carMeshes.has(key)) {
      carMeshes.set(key, { near: view.upload(buildCar(body, { police })), full: view.upload(buildCar(body, { police, wheels: true })) });
    }
    return carMeshes.get(key);
  }
  const wheels = [view.upload(buildWheel(0.4, 0.32, -1)), view.upload(buildWheel(0.4, 0.32, 1))];

  const props = { pod: view.upload(buildPod()), mine: view.upload(buildMine()), drone: view.upload(buildDrone()), bird: view.upload(buildBird()) };
  const recorder = createRecorder();
  let radioWait = 0, ghost = null, flocks = [], flame = [0.3, 0.7, 1], said = {}, lastPlace = 0, tankFull = true;
  const aheadOf = new Map();
  const WHITE = [1, 1, 1];
  function prop(list, handle, x, y, z, h) {
    if (Math.abs(x - cam.eye[0]) + Math.abs(z - cam.eye[2]) > 240) return;
    list.push({ handle, model: M4.model(new Float32Array(16), x, y, z, h, 0, 0), x, y, z, paint: WHITE, brake: 0, part: true });
  }

  // World matrix for one wheel: car transform, then offset, steer and spin.
  function wheelMatrix(car, spot, spin, steer) {
    const [lx, ly, lz, front] = spot;
    M4.model(carM, car.x, car.y, car.z, car.h, car.pitch, car.roll);
    M4.model(partM, lx, ly, lz, front ? -steer * 0.42 : 0, spin, 0);
    return M4.mul(new Float32Array(16), carM, partM);
  }
  const carM = new Float32Array(16), partM = new Float32Array(16);

  function loadWorld(track, features = placeFeatures(track, rng(track.def.seed * 131))) {
    if (world && world.id === track.def.id) return;
    if (world) [world.solidH, world.roadH, world.groundH].forEach(view.free);
    const city = buildCity(track, { features });
    city.solidH = view.upload(city.solid); city.roadH = view.upload(city.road); city.groundH = view.upload(city.ground);
    city.solid = city.road = city.ground = null;
    city.id = track.def.id; city.theme = themeOf(track.def); city.track = track;
    world = city;
  }

  function preview(id) {
    if (!world) loadWorld(buildTrack(TRACKS[0]));
    const stats = carStats(id, saved().up[id]);
    showroom = makeCar(world.track, stats, 14, 0, { paintRgb: paintOf(saved(), id), glowRgb: glowOf(saved(), id) });
    showroom.mesh = carMesh(CARS.find(c => c.id === id).body);
  }

  function toMenu() {
    state = 'menu'; race = null; particles.length = 0;
    ctx.setControls('menu'); hud.show(false); sound.quiet(); ctx.audio.song(SONGS.menu);
  }

  // Gives a car its model and colours. Police units can join a chase after it has started.
  function dress(c) {
    c.mesh = carMesh(c.stats.body, c.kind === 'cop' || c.kind === 'block');
    c.paintRgb = c === race.player ? c.paint : hex(c.paint);
    c.glowRgb = c === race.player ? c.glow : c.glow ? hex(c.glow) : null;
  }

  function start(ev) {
    event = ev;
    screens.clear();
    const save = saved();
    race = makeRace(ev, ctx.difficulty, ownedStats(save), { paint: paintOf(save, save.car), glow: glowOf(save, save.car), seed: Math.floor(Math.random() * 1e6), nemesis: nemesisOf(save) });
    flame = flameOf(save); said = {}; lastPlace = 0; tankFull = true;
    loadWorld(race.track, race.features);
    skids.length = 0;
    for (const pod of race.pods) { const at = race.track.at(pod.s, pod.lat); pod.x = at.x; pod.y = at.y; pod.z = at.z; }
    for (const c of race.cars) dress(c);
    state = 'race'; wrongT = 0; particles.length = 0; prev = new Map(); confetti = 0; trails.clear();
    radioWait = 5; aheadOf.clear(); recorder.restart();
    ghost = ev.type === 'trial' ? save.ghost[ev.track] || null : null;
    race.ghostTime = ghost ? ghost.t : 0;
    // Birds over the daylight courses, in a few loose flocks along the way.
    flocks = world.theme.day > 0.5 ? [0.04, 0.37, 0.71].map(k => race.track.at(race.track.length * k, 0)) : [];
    cam.yaw = race.player.h;
    ctx.setControls('drive'); hud.setTrack(race.track); hud.show(true);
    ctx.audio.song(SONGS.race); ctx.audio.intensity(0.35);
    const touch = ctx.input.device === 'touch';
    hud.message(ev.name, 1.1);
    if (touch) ctx.toast('Accelerator is automatic. Hold Drift while turning.');
    else ctx.toast(`${ctx.input.hint('gas')} drive · ${ctx.input.hint('drift')} drift · ${ctx.input.hint('nitro')} nitro · ${ctx.input.hint('item')} item`);
    snapCamera();
  }

  const screens = createScreens({
    ui: root, save: () => saved(), commit: () => ctx.save.commit(), start, exit: () => ctx.exit(),
    preview, click: n => ctx.audio.play(n), difficulty: ctx.difficulty
  });
  // Leaving the results or a menu for another screen always returns to the menu state.
  const hub = () => { toMenu(); screens.hub(); };

  function chatter(who, kind, now) {
    if (!who || (radioWait > 0 && !now) || race.over) return;
    const own = RADIO[who.name] || (who.me && STYLE_RADIO[who.me.style]) || RADIO.any;
    const lines = own[kind] || RADIO.any[kind];
    const crew = CREWS.find(c => c.boss === who.name);
    hud.radio(who.name, lines[Math.floor(Math.random() * lines.length)], crew ? crew.color : who.paint);
    radioWait = 7;
  }
  // Ines, your mechanic, on the radio. once: say this kind of thing a single time per race.
  function ines(kind, name, now, once) {
    if ((radioWait > 0 && !now) || race.over || (once && said[kind]) || !INES[kind]) return;
    said[kind] = true;
    const lines = INES[kind];
    hud.radio('Ines', lines[Math.floor(Math.random() * lines.length)].replace('{n}', name || ''), PEOPLE.ines.color);
    radioWait = 6;
  }
  function watchRace() {
    const p = race.player;
    if (race.time > 1.4) ines(race.type, '', true, true);
    if (race.rivals.length && race.time > 6) {
      const place = position(race);
      if (place === 1 && lastPlace > 1) ines('lead', '', false, true);
      lastPlace = place;
      const g = race.rivals.find(r => r.grudge);
      if (g && g.prog - p.prog > 4 && g.prog - p.prog < 30) ines('grudge', g.name, false, true);
    }
    if (p.nitro > 0.995 && !tankFull && !p.boosting && race.time > 8) ines('nitro', '', false, true);
    tankFull = p.nitro > 0.9;
  }
  // A word from a rival when the two of you swap places.
  function watchRivals() {
    const p = race.player;
    for (const r of race.rivals) {
      const gap = r.prog - p.prog, was = aheadOf.get(r);
      if (Math.abs(gap) < 2.5) continue;
      const is = gap > 0;
      if (was !== undefined && was !== is && Math.abs(gap) < 20 && race.time > 4) chatter(r, is ? 'passedYou' : 'youPassed');
      aheadOf.set(r, is);
    }
  }
  // Keeps this lap's path, and saves it as the new ghost when it is the fastest yet.
  function trial(lap) {
    const p = race.player;
    if (lap) {
      const save = saved(), old = save.ghost[event.track];
      if (!old || lap.time < old.t) {
        save.ghost[event.track] = recorder.take(lap.time); ctx.save.commit();
        hud.message(old ? `NEW GHOST −${(old.t - lap.time).toFixed(2)}s` : 'GHOST SET', 1.8);
      } else hud.message(`+${(lap.time - old.t).toFixed(2)}s`, 1.4);
      ghost = save.ghost[event.track]; race.ghostTime = ghost.t;
      recorder.restart();
    }
    if (race.time >= 0 && !p.finished) recorder.sample(race.time - p.lapStart, p);
  }

  function handleEvents() {
    const p = race.player;
    for (const e of race.events) {
      if (e.type === 'count') { hud.message(e.n ? String(e.n) : 'GO!', 0.85); ctx.audio.play(e.n ? 'countdown' : 'go'); }
      else if (e.type === 'lap' && e.lap < race.laps) {
        if (e.lap === Math.ceil(race.laps) - 1) { if (race.type === 'duel') chatter(race.rivals[0], 'final', true); else ines('final', '', true); } hud.message(e.lap === Math.ceil(race.laps) - 1 ? 'FINAL LAP' : `LAP ${e.lap + 1}`); ctx.audio.play('coin'); }
      else if (e.type === 'bank') { hud.message(`+${e.pts.toLocaleString('en')}`, 0.9); ctx.audio.play('coin', { volume: 0.6 }); }
      else if (e.type === 'chainlost') { hud.message('CHAIN LOST', 0.9); ctx.audio.play('error'); }
      else if (e.type === 'near') { hud.message('NEAR MISS', 0.6); ctx.audio.play('whoosh'); }
      else if (e.type === 'ram') { flash = 1; ctx.audio.play('bighit'); ines(race.integrity < 0.35 ? 'danger' : 'ram', '', race.integrity < 0.35, true); }
      else if (e.type === 'wide') { if (e.ahead) ines('wide', e.name); }
      else if (e.type === 'launch') { hud.message('PERFECT START', 1); ctx.audio.play('power'); }
      else if (e.type === 'jump') ctx.audio.play('jump');
      else if (e.type === 'pickup') ctx.audio.play('coin');
      else if (e.type === 'slip') { hud.message('SLIPSTREAM', 0.8); ctx.audio.play('whoosh'); }
      else if (e.type === 'used') ctx.audio.play(e.item === 'charge' ? 'power' : e.item === 'pulse' ? 'explode' : e.item === 'drone' ? 'whoosh' : 'confirm', { volume: 0.7 });
      else if (e.type === 'blocked') { hud.message('BLOCKED', 0.9); ctx.audio.play('hit'); }
      else if (e.type === 'zapped') { hud.message('ZAPPED', 1); ctx.audio.play('explode', { volume: 0.7 }); ctx.input.rumble(0.8, 220); shake = 0.9; flash = 0.6; ines('zapped', '', false, true); }
      else if (e.type === 'hitrival') { hud.message(`HIT ${e.name.toUpperCase()}`, 1); chatter(race.rivals.find(r => r.name === e.name), 'hit'); }
      else if (e.type === 'incoming') { hud.message('INCOMING', 0.9); ctx.audio.play('error'); }
      else if (e.type === 'boom') burst(e.x, e.y, e.z);
      else if (e.type === 'land') { hud.message(e.roll ? 'BARREL ROLL' : `AIR ${e.air.toFixed(1)}s`, 0.9); ctx.audio.play('land'); shake = 0.5; spark(p, 10); }
      else if (e.type === 'pad') ctx.audio.play('power', { volume: 0.6 });
      else if (e.type === 'turbo') { hud.message(e.tier > 1 ? 'SUPER TURBO' : 'TURBO', 0.7); ctx.audio.play('whoosh'); }
      else if (e.type === 'takedown') { hud.message(e.cop ? 'COP DOWN' : 'TAKEDOWN', 1.1); ctx.audio.play('explode', { volume: 0.7 }); ctx.input.rumble(0.8, 200); shake = 0.8; ines('takedown', '', false, true); }
      else if (e.type === 'out') { hud.message(`${e.name.toUpperCase()} IS OUT · ${e.left} LEFT`, 1.4); ctx.audio.play('error'); }
      else if (e.type === 'roadblock') { hud.message(`ROADBLOCK · GAP ON THE ${e.side > 0 ? 'RIGHT' : 'LEFT'}`, 2.2); ctx.audio.play('error'); ines('block', '', true); }
      else if (e.type === 'spikes') { hud.message(`SPIKE STRIP · KEEP ${e.side > 0 ? 'RIGHT' : 'LEFT'}`, 2.2); ctx.audio.play('error'); ines('spikes', '', true, true); }
      else if (e.type === 'spiked') { hud.message('TYRES HIT', 1.2); ctx.audio.play('explode', { volume: 0.7 }); ctx.input.rumble(0.9, 260); shake = 1; flash = 0.8; }
      else if (e.type === 'heat') { hud.message(`HEAT ${e.level}`, 1.3); ctx.audio.play('power', { volume: 0.5 }); ines('heat', '', true); }
      else if (e.type === 'rejoin') hud.message('POLICE AHEAD', 1.2);
      else if (e.type === 'camera') { hud.message(`${e.kmh} KM/H`, 0.9); ctx.audio.play(e.kmh > 250 ? 'power' : 'coin', { volume: 0.7 }); flash = Math.max(flash, 0.35); }
      else if (e.type === 'gate') { hud.message(`+${e.more.toFixed(1)} s`, 0.8); ctx.audio.play('coin'); }
      else if (e.type === 'win') { hud.message('FINISH!', 2.2); ctx.audio.play('win'); sound.quiet(); confetti = 1.6; }
      else if (e.type === 'lose') { hud.message(String(e.reason).toUpperCase(), 2.2); ctx.audio.play('lose'); sound.quiet(); }
    }
    race.events.length = 0;
    if (p.hitNow > 3) {
      shake = Math.min(1, p.hitNow / 18);
      ctx.audio.play('hit', { volume: clamp(p.hitNow / 20, 0.2, 1) });
      ctx.input.rumble(clamp(p.hitNow / 20, 0.2, 1), 120);
      spark(p, 8);
    }
  }

  function emit(x, y, z, vx, vy, vz, life, size, grow, color, alpha, soft) {
    if (particles.length < 380) particles.push({ x, y, z, vx, vy, vz, life, max: life, size, grow, color, alpha, soft });
  }
  function spark(car, n) {
    for (let i = 0; i < n * ctx.quality.particles; i++) {
      emit(car.x, car.y + 0.6, car.z, car.vx * 0.6 + (Math.random() - 0.5) * 12, Math.random() * 6, car.vz * 0.6 + (Math.random() - 0.5) * 12, 0.35, 0.16, 0, [1, 0.7, 0.25], 1, false);
    }
  }
  function burst(x, y, z) {
    for (let i = 0; i < 22 * ctx.quality.particles; i++) {
      emit(x, y + 0.6, z, (Math.random() - 0.5) * 16, Math.random() * 9, (Math.random() - 0.5) * 16, 0.55, 0.3, 0.4, i % 2 ? [1, 0.55, 0.2] : [0.8, 0.35, 1], 1, false);
    }
  }
  const BLUE = [0.3, 0.7, 1], SPRAY = [0.62, 0.68, 0.82], POWDER = [0.95, 0.97, 1], DUST = [0.82, 0.64, 0.44];
  const PARTY = [[1, 0.25, 0.45], [0.2, 0.85, 1], [1, 0.82, 0.2], [0.55, 1, 0.35]];
  function effects(dt) {
    if (confetti > 0 && !ctx.settings.reducedMotion) {
      confetti -= dt;
      const p = race.player, n = Math.ceil(3 * ctx.quality.particles);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, r = 2 + Math.random() * 7;
        emit(p.x + Math.cos(a) * r, p.y + 4 + Math.random() * 3, p.z + Math.sin(a) * r, p.vx * 0.9 + (Math.random() - 0.5) * 3, 2 + Math.random() * 2, p.vz * 0.9 + (Math.random() - 0.5) * 3, 1.1, 0.2, 0, PARTY[(Math.random() * 4) | 0], 1, false);
      }
    }
    const th = world.theme, kickUp = th.wet > 0.3 ? SPRAY : th.snow ? POWDER : th.scape === 3 ? DUST : null, kickAlpha = th.scape === 3 ? 0.1 : 0.17;
    const streaks = world.theme.day < 0.5 && ctx.quality.level >= 2 && !(trailTick++ & 1);
    for (const c of race.cars) {
      if (c.kind === 'traffic') continue;
      const fx = Math.sin(c.h + (c.yawOff || 0)), fz = Math.cos(c.h + (c.yawOff || 0));
      const near = Math.abs(c.x - race.player.x) + Math.abs(c.z - race.player.z) < 90;
      if (streaks) {
        let t = trails.get(c);
        if (!t) trails.set(c, t = []);
        if (near && c.speed > 26) { const half = c.stats.body.len / 2; t.push(c.x - fx * half, c.y + 0.65, c.z - fz * half, fz, fx); if (t.length > 40) t.splice(0, 5); }
        else if (t.length) t.splice(0, 5);
      }
      if (!near) continue;
      for (const s of [-0.8, 0.8]) {
        const x = c.x - fx * 1.5 - fz * s, z = c.z - fz * 1.5 + fx * s;
        const slide = (c.drifting && Math.abs(c.slip) > 0.14 || c.sliding) && !c.air;
        if (slide) skids[skidAt++ % 360] = [x, c.y + 0.02, z];
        if (slide && Math.random() < 0.5 * ctx.quality.particles) emit(x, c.y + 0.25, z, c.vx * 0.15, 0.7, c.vz * 0.15, 0.7, 0.5, 2.6, [0.55, 0.57, 0.68], 0.3, true);
        if (c.boosting) emit(c.x - fx * 2.3 - fz * s * 0.5, c.y + 0.45, c.z - fz * 2.3 + fx * s * 0.5, c.vx - fx * 9, 0, c.vz - fz * 9, 0.09, 0.34, -2, c === race.player ? flame : BLUE, 1, false);
      }
      // Spray off a wet road, powder off snow, dust in the desert.
      if (kickUp && c.speed > 24 && !c.air && Math.random() < 0.3 * ctx.quality.particles) {
        const side = Math.random() < 0.5 ? -0.8 : 0.8;
        emit(c.x - fx * 1.9 - fz * side, c.y + 0.25, c.z - fz * 1.9 + fx * side, c.vx * 0.35 + (Math.random() - 0.5) * 2, 1.4 + Math.random(), c.vz * 0.35 + (Math.random() - 0.5) * 2, 0.5, 0.45, 3.4, kickUp, kickAlpha, true);
      }
      if (c.scrape > 0.9 && Math.random() < 0.6) spark(c, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const q = particles[i];
      q.life -= dt;
      if (q.life <= 0) { particles[i] = particles[particles.length - 1]; particles.pop(); continue; }
      q.x += q.vx * dt; q.y = q.y + q.vy * dt; q.z += q.vz * dt; q.size = Math.max(0.05, q.size + q.grow * dt);
      if (!q.soft) q.vy -= 9 * dt;
    }
  }

  function cameraTarget(c) {
    const speed = clamp(Math.abs(c.speed) / 80, 0, 1.3);
    return { speed, velYaw: Math.hypot(c.vx, c.vz) > 8 && c.speed > 0 ? Math.atan2(c.vx, c.vz) : c.h };
  }
  function chase(x, y, z, car, dt) {
    const { speed, velYaw } = cameraTarget(car);
    const want = car.h + wrapAngle(velYaw - car.h) * 0.55;
    cam.yaw = wrapAngle(cam.yaw + wrapAngle(want - cam.yaw) * (1 - Math.exp(-7 * dt)));
    const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
    const fast = car.boosting || car.turbo > 0;
    const fov = 1.05 + speed * 0.2 + (car.boosting ? 0.14 : car.turbo > 0 ? 0.07 : 0);
    cam.fov = damp(cam.fov, fov, 5, dt);
    cam.pull = damp(cam.pull || 0, fast ? 1 : 0, fast ? 6 : 2.5, dt);       // the car surges away from the camera under boost
    if (camMode === 1) {      // bonnet view
      cam.eye = [x + Math.sin(car.h) * 0.6, y + 1.5, z + Math.cos(car.h) * 0.6];
      cam.look = [x + fx * 14, y + 1.0 - car.pitch * 12, z + fz * 14];
    } else {
      const back = (camMode === 2 ? 10 : 6.6) + cam.pull * 1.1, up = camMode === 2 ? 4.2 : 2.5;
      cam.eye = [x - fx * back, y + up + car.pitch * back * 0.6, z - fz * back];
      cam.look = [x + fx * 5, y + 1.1 - car.pitch * 4, z + fz * 5];
    }
    if (race && !ctx.settings.reducedMotion) showpiece(x, y, z, car, dt);
    cam.roll = ctx.settings.reducedMotion ? 0 : damp(cam.roll, car.steer * speed * 0.035, 4, dt);
    // Near top speed the picture trembles a little; a knock shakes it properly.
    const buzz = shake + (camMode !== 1 ? clamp(speed - 0.82, 0, 0.4) * 0.12 : 0);
    if (buzz > 0 && !ctx.settings.reducedMotion) {
      cam.eye[0] += (Math.random() - 0.5) * buzz * 0.35;
      cam.eye[1] += (Math.random() - 0.5) * buzz * 0.3;
    }
  }
  // Two set pieces: a sweep around the grid during the countdown, and a slow circle of the car after the flag.
  function showpiece(x, y, z, car, dt) {
    const pre = race.time < 0, post = race.over;
    cam.show = damp(cam.show || 0, pre && race.time < -0.7 || post ? 1 : 0, post ? 2.2 : 5, dt);
    if (cam.show < 0.004) { cam.spin = 0; return; }
    if (post) cam.spin = (cam.spin || 0) + dt * 0.5;
    const t = clamp((race.time + 3.2) / 2.5, 0, 1), ease = t * t * (3 - 2 * t);
    const a = car.h + (post ? 2.5 + cam.spin : lerp(2.75, 0.35, ease)), r = post ? 7.4 : lerp(9.5, 7, ease), up = post ? 1.35 : lerp(1.1, 2.3, ease);
    const eye = [x - Math.sin(a) * r, y + up, z - Math.cos(a) * r], look = [x, y + 0.75, z], k = cam.show * cam.show * (3 - 2 * cam.show);
    for (let i = 0; i < 3; i++) { cam.eye[i] = lerp(cam.eye[i], eye[i], k); cam.look[i] = lerp(cam.look[i], look[i], k); }
    cam.fov = lerp(cam.fov, 0.95, k * 0.6);
  }
  function snapCamera() {
    const p = race.player;
    cam.yaw = p.h; cam.show = 1; cam.spin = 0; cam.pull = 0;
    chase(p.x, p.y, p.z, p, 1);
  }

  function update(dt) {
    time += dt;
    flash = Math.max(0, flash - dt * 2.5); shake = Math.max(0, shake - dt * 3);
    if (state !== 'race') return;
    const input = ctx.input, p = race.player;
    const brake = input.value('brake');
    const gas = input.device === 'touch' ? (brake > 0 ? 0 : 1) : input.value('gas');
    if (input.pressed('camera')) camMode = (camMode + 1) % 3;
    wrongT = p.wrongWay || (Math.abs(p.speed) < 2 && race.time > 3 && gas > 0.5) ? wrongT + dt : 0;
    if (wrongT > 0.2 && p.wrongWay) hud.message('WRONG WAY', 0.2);
    if (input.pressed('reset') || (wrongT > 2.5 && ctx.difficulty.assist > 0 && !race.over)) { resetPlayer(race); wrongT = 0; }
    for (const c of race.cars) { if (!c.mesh) dress(c); prev.set(c, [c.x, c.y, c.z, c.h]); }
    stepRace(race, { steer: input.axis('steer'), throttle: gas, brake, drift: input.down('drift'), nitro: input.down('nitro'), item: input.down('item') }, dt);
    radioWait -= dt;
    const lap = race.events.find(e => e.type === 'lap');
    handleEvents();
    if (race.type === 'trial') trial(lap);
    watchRivals();
    watchRace();
    effects(dt);
    sirenNear = 0;
    if (!race.over) for (const c of race.cops) sirenNear = Math.max(sirenNear, 1 - Math.hypot(c.x - p.x, c.z - p.z) / 90);
    sound.update(race.over ? null : p, gas, clamp(sirenNear, 0, 1), dt);
    ctx.audio.intensity(clamp(0.3 + Math.abs(p.speed) / 110 + (p.boosting ? 0.3 : 0), 0, 1));
    hud.update(race, dt, ctx.input.device === 'touch' ? '' : ctx.input.hint('item'));
    // Pay out and save the moment the race is decided, so closing the app during the finish loses nothing.
    if (race.over && race.pay === undefined) {
      race.pay = settle(saved(), event, race.result, ctx.difficulty);
      ctx.save.commit();
    }
    if (race.over && race.endIn <= 0) {
      const done = event, result = race.result, pay = race.pay;
      toMenu();
      preview(saved().car);
      screens.results(done, result, pay, () => start(done));
    }
  }

  function carScene(list, c, x, y, z, h, brake) {
    const flip = c.airRoll || 0;   // barrel rolls turn about the middle of the car, not its wheels
    const car = { handle: c.mesh.full, x, y: y + 0.7 * (1 - Math.cos(flip)) + (c.sus || 0), z, h, pitch: c.pitch + (c.dive || 0), roll: c.roll + flip, paint: c.paintRgb, brake, ground: y - (c.air || 0) };
    list.push(car);
    if (Math.abs(x - cam.eye[0]) + Math.abs(z - cam.eye[2]) < 45) {
      car.near = c.mesh.near;
      for (const spot of wheelSpots(c.stats.body)) {
        list.push({ handle: wheels[spot[0] > 0 ? 1 : 0], model: wheelMatrix(car, spot, c.wheel || 0, c.steer || 0), x, y, z, paint: c.paintRgb, brake: 0, part: true });
      }
    }
  }

  function render(alpha, frameDt) {
    // The garage turntable does not need the full frame rate.
    if (state === 'menu' && (menuFrame++ & 1)) return;
    const cars = [], shown = [];
    let target = null;
    if (race) {
      for (const c of race.cars) {
        if (!c.mesh) dress(c);            // a police unit that joined during the last update
        const b = prev.get(c);
        let x = c.x, y = c.y, z = c.z, h = c.h;
        if (b && Math.abs(b[0] - c.x) < 8 && Math.abs(b[2] - c.z) < 8) {
          x = lerp(b[0], c.x, alpha); y = lerp(b[1], c.y, alpha); z = lerp(b[2], c.z, alpha); h = b[3] + wrapAngle(c.h - b[3]) * alpha;
        }
        shown.push({ c, x, y, z, h: h + (c.yawOff || 0) });
        if (c === race.player) target = shown[shown.length - 1];
      }
      chase(target.x, target.y, target.z, race.player, Math.min(0.05, frameDt));
      for (const pod of race.pods) if (pod.cool <= 0) prop(cars, props.pod, pod.x, pod.y + 1.35 + Math.sin(time * 3 + pod.lat) * 0.15, pod.z, time * 1.8);
      for (const m of race.mines) prop(cars, props.mine, m.x, m.y, m.z, time);
      for (const d of race.drones) if (d.x !== undefined) prop(cars, props.drone, d.x, d.y, d.z, d.h);
      flocks.forEach((f, k) => {
        for (let i = 0; i < 5; i++) {
          const a = time * (0.22 + k * 0.03) + i * 0.33 + k * 2, r = 34 + i * 3;
          prop(cars, props.bird, f.x + Math.cos(a) * r, f.y + 17 + Math.sin(time * 2.3 + i) * 0.7 + i * 0.5, f.z + Math.sin(a) * r, -a);
        }
      });
      // The ghost car runs your best lap alongside you, drawn see-through and never solid.
      const g = ghost && race.time > 0 && !race.over ? ghostAt(ghost, race.time - race.player.lapStart) : null;
      if (g) cars.push({ handle: target.c.mesh.full, x: g.x, y: g.y, z: g.z, h: g.h, pitch: 0, roll: 0, paint: [0.55, 0.9, 1], brake: 0, part: true, ghost: true });
      for (const s of shown) {
        if (s.c !== race.player || camMode !== 1 || cam.show > 0.02) carScene(cars, s.c, s.x, s.y, s.z, s.h, s.c === race.player ? ctx.input.value('brake') : 0);
      }
    } else if (showroom) {
      const s = showroom, a = time * 0.22 + 2.4;
      const wide = ctx.view.w > ctx.view.h;
      cam.eye = [s.x + Math.sin(a) * 8, s.y + 2.2, s.z + Math.cos(a) * 8];
      // Aim left of the car so it sits to the right of the menu.
      const shift = wide ? -2.4 : 0;
      cam.look = [s.x + Math.cos(a) * shift, s.y + 0.7, s.z - Math.sin(a) * shift];
      cam.fov = 0.9; cam.roll = 0;
      carScene(cars, s, s.x, s.y, s.z, s.h, 0);
      shown.push({ c: s, x: s.x, y: s.y, z: s.z, h: s.h });
    } else return;

    view.draw({
      city: world, theme: world.theme, cars, cam, time,
      dry: !!(race && world.tunnel && race.player.s > world.tunnel.s0 - 8 && race.player.s < world.tunnel.s1 + 8),
      // The edges of the picture streak under boost, and a little at the car's top speed.
      rush: !race || ctx.settings.reducedMotion ? 0 : race.player.boosting ? 1 : clamp((race.player.speed / race.player.stats.speed - 0.86) * 2.2, 0, 0.32) + (race.player.turbo > 0 ? 0.3 : 0),
      flash: ctx.settings.reducedMotion ? 0 : flash,
      softSprites(push) {
        for (const s of skids) if (Math.abs(s[0] - cam.eye[0]) + Math.abs(s[2] - cam.eye[2]) < 110) push(s[0], s[1], s[2], 0, 0, 0, 0.5, 0.36, true);
        // A shadow under each car, and in daylight a second one thrown away from the sun.
        const sun = world.theme.sunDir, long = world.theme.day > 0.5 ? 1.1 / Math.max(0.35, sun[1]) : 0;
        for (const s of shown) {
          const gy = s.y - (s.c.air || 0) + 0.04;
          push(s.x, gy, s.z, 0, 0, 0, 0.75, 2.7, true);
          if (long) push(s.x - sun[0] * long, gy, s.z - sun[2] * long, 0, 0, 0, 0.42, 2.5, true);
        }
        if (race && race.spikes) for (const k of race.spikes) for (let i = 0; i <= 14; i++) push(k.ax + (k.bx - k.ax) * i / 14, k.y + 0.03, k.az + (k.bz - k.az) * i / 14, 0.02, 0.02, 0.03, 0.95, 0.75, true);
        for (const q of particles) if (q.soft) push(q.x, q.y, q.z, q.color[0], q.color[1], q.color[2], q.alpha * (q.life / q.max), q.size, false);
      },
      lightSprites(push) {
        const blink = Math.floor(time * 5) % 2;
        for (const s of shown) {
          const fx = Math.sin(s.h), fz = Math.cos(s.h), half = s.c.stats.body.len / 2, g = s.c.glowRgb;
          if (g) push(s.x, s.y + 0.06, s.z, g[0], g[1], g[2], 0.3, 2.5, true);
          push(s.x + fx * (half + 5), s.y + 0.07, s.z + fz * (half + 5), 0.8, 0.82, 1, 0.22, 5, true);
          if (world.theme.day < 0.5 && s.c.kind !== 'traffic') push(s.x + fx * (half + 12), s.y + 0.07, s.z + fz * (half + 12), 0.8, 0.82, 1, 0.1, 7.5, true);
          for (const side of [-0.55, 0.55]) {
            push(s.x - fx * half - fz * side, s.y + 0.65, s.z - fz * half + fx * side, 1, 0.08, 0.12, 0.7, 0.55, false);
            push(s.x + fx * half - fz * side, s.y + 0.55, s.z + fz * half + fx * side, 1, 0.95, 0.8, 0.3, 0.55, false);
          }
          const t = s.c.turbo > 0 && !s.c.boosting, sparks = s.c.drifting && s.c.turboTier;
          if (t || sparks) for (const side of [-0.8, 0.8]) {
            const big = sparks ? s.c.turboTier : 1.5;
            push(s.x - fx * (half - 0.4) - fz * side, s.y + 0.3, s.z - fz * (half - 0.4) + fx * side, big > 1 ? 1 : 0.3, big > 1 ? 0.55 : 0.75, big > 1 ? 0.1 : 1, 0.9, 0.5 + big * 0.2 + Math.random() * 0.25, false);
          }
          if (s.c.kind === 'cop' || s.c.kind === 'block') push(s.x, s.y + 1.6, s.z, blink ? 1 : 0.1, 0.15, blink ? 0.15 : 1, 0.9, 3.2, false);
        }
        for (const q of particles) if (!q.soft) push(q.x, q.y, q.z, q.color[0], q.color[1], q.color[2], q.alpha * (q.life / q.max), q.size, false);
        if (!race) return;
        for (const t of trails.values()) for (let i = 0; i < t.length; i += 5) {
          const a = 0.32 * (i + 5) / t.length;
          for (const side of [-0.55, 0.55]) push(t[i] - t[i + 3] * side, t[i + 1], t[i + 2] + t[i + 4] * side, 1, 0.08, 0.14, a, 0.42, false);
        }
        for (const pod of race.pods) if (pod.cool <= 0 && Math.abs(pod.x - cam.eye[0]) + Math.abs(pod.z - cam.eye[2]) < 130) push(pod.x, pod.y + 1.35, pod.z, 1, 0.7, 0.2, 0.28, 2.2, false);
        // Speed cameras and checkpoints: a pair of light posts, the next one brighter.
        if (race.gates) race.gates.forEach((g, k) => {
          if (Math.abs(g.ax - cam.eye[0]) + Math.abs(g.az - cam.eye[2]) > 420) return;
          const next = k === race.gate % race.gates.length, trap = race.type === 'trap';
          for (let i = 0; i < 6; i++) for (const [x, z] of [[g.ax, g.az], [g.bx, g.bz]]) push(x, g.y + 0.6 + i * 0.9, z, trap ? 0.35 : 0.3, trap ? 0.7 : 1, trap ? 1 : 0.45, next ? 0.95 : 0.3, next ? 1.2 : 0.8, false);
          if (next) for (let i = 1; i < 8; i++) push(g.ax + (g.bx - g.ax) * i / 8, g.y + 5.6, g.az + (g.bz - g.az) * i / 8, trap ? 0.35 : 0.3, trap ? 0.7 : 1, trap ? 1 : 0.45, 0.6, 0.6, false);
        });
        if (race.spikes) for (const k of race.spikes) for (let i = 0; i <= 14; i++) {
          const f = i / 14, on = (i + Math.floor(time * 6)) % 2;
          push(k.ax + (k.bx - k.ax) * f, k.y + 0.25, k.az + (k.bz - k.az) * f, 1, on ? 0.15 : 0.6, 0.1, on ? 0.95 : 0.5, on ? 1.1 : 0.7, false);
        }
        // From heat 4 a helicopter holds its searchlight on you.
        if (race.heat >= 4 && target && !race.over) {
          const wx = Math.sin(time * 0.9) * 2.5, wz = Math.cos(time * 0.7) * 2.5;
          push(target.x + wx, target.y + 0.1, target.z + wz, 0.75, 0.85, 1, 0.16, 9, true);
          push(target.x + wx * 4 - 18, target.y + 46, target.z + wz * 4 - 12, 1, 0.2, 0.2, blink ? 0.9 : 0.2, 1.6, false);
          push(target.x + wx * 4 - 18, target.y + 45.4, target.z + wz * 4 - 12, 0.9, 0.95, 1, 0.9, 1.1, false);
        }
        for (const m of race.mines) push(m.x, m.y + 0.5, m.z, 0.7, 0.25, 1, m.arm > 0 ? 0.25 : 0.45 + 0.3 * Math.sin(time * 9), 2, false);
        for (const d of race.drones) if (d.x !== undefined) push(d.x, d.y, d.z, 1, 0.3, 0.2, 0.8, 1.5, false);
        for (const s of shown) if (s.c.shield > 0) for (let i = 0; i < 10; i++) {
          const a = i / 10 * Math.PI * 2 + time * 3;
          push(s.x + Math.cos(a) * 2.3, s.y + 0.7 + Math.sin(a * 2 + time * 5) * 0.25, s.z + Math.sin(a) * 2.3, 0.25, 0.9, 0.8, 0.75, 0.6, false);
        }
        for (const w of race.pulses) {
          const r = 2 + w.t / 0.45 * 15;
          for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; push(w.car.x + Math.cos(a) * r, w.car.y + 0.6, w.car.z + Math.sin(a) * r, 0.35, 0.75, 1, 1 - w.t / 0.45, 1.6, false); }
        }
      }
    });
  }

  hub();

  return {
    update,
    render,
    resize(v) { view.resize(v, ctx.quality); menuFrame = 0; root.classList.toggle('na-touch', ctx.input.device === 'touch'); },
    setQuality(q) { view.resize(ctx.view, q); menuFrame = 0; },
    pause() { sound.quiet(); },
    resume() { screens.focus(); },
    pauseItems() {
      return state === 'race' ? [
        { label: 'Restart race', run: () => start(event) },
        { label: 'Quit race', run: () => { hub(); } }
      ] : [];
    },
    destroy() {
      screens.clear(); hud.destroy(); sound.destroy(); view.destroy();
      root.remove(); styleEl.remove();
      world = null; race = null; carMeshes.clear();
    },
    // Used by tests.
    debug: { start: id => start(EVENTS.find(e => e.id === id)), get race() { return race; }, get state() { return state; }, get tunnel() { return world && world.tunnel; } }
  };
}

export default {
  id: 'neon-apex',
  saveVersion: 1,
  newSave,
  describe(d) { const n = Object.keys(d.done || {}).length; return `${n}/${EVENTS.length} events, $${(Number(d.cash) || 0).toLocaleString('en')}`; },
  controls,
  async create(ctx) { return create(ctx); }
};
