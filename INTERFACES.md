# Shared interfaces (v1)

This is the contract between the shell (menu, saves, sync, controls, sound, quality)
and a game. A game owns `src/games/<id>/` and nothing else. The shell owns the rest.
If a game needs a change here, message the "Build game menu and offline saves" thread.

## Working copy and shipping

Clone singhkulneet/arcadia.io, `npm install`, `npm run dev` (builds dist/dev.html). Work only in `src/games/<your id>/`.
Commit your source, but never `games.html` or `docs/`, then run `npm run ship`: it rebases on main, rebuilds those two and pushes,
and retries if another thread got there first. Set `ready: true` in your info.js when the game is worth playing; until then the
menu says "Soon". Every push goes live on the person's site, so ship only what runs.
To reuse another game's code, import it from its folder (`../neon-apex/city.js`) and tell that game's thread you depend on it.

Never put a key, token or password in the code, a test, a commit message or a URL: the repo and site are public. A check runs before
every push and stops it if it finds one. Don't bypass it with `--no-verify`.

## Quality gate

Nothing reaches the site without passing it. `npm run ship` runs it for every game your change touches (all games if shared code
changed) and stops if it fails. Run it yourself with `npm run gate -- <id>`. For the touched games it then runs the fit check (`npm run fit -- <id>`, see "Everything has to fit").

- The shared part, `test/gate.mjs`, needs nothing from a game. It opens the game at iPhone sideways, iPhone upright (if `orientation`
  allows), Android sideways and computer sizes, takes the default button on each menu until play starts, mashes the controls with real
  touch and key events, and fails on: a page or console error, a button off the screen or under 36 px on a touchscreen (28 if it is long), play without
  touch controls or keys, a blank or frozen picture, an update over 4 ms, or an exit that throws or leaves a canvas behind.
- So: a first-time player must reach play by taking the default (focused, or the first that says play, start, quick or continue) on
  each menu, within a dozen taps. Optionally put `gate: { phase() }` on your instance, returning `'menu'`, `'play'` or `'over'`.
- Your part is `test/<id>.test.mjs`. Keep the simulation and the computer players free of DOM and three.js so node can run them,
  seeded and repeatable. Expected tests: **reach** (every platform, pickup or part of the field can be got to, and nothing gets stuck),
  **physics** (nothing passes through walls at top speed, nothing gains speed from a bounce), **balance** (computer against computer
  over a few hundred fast matches: no character, car or team wins much over 60%), and **easy start** (a clumsy bot with near-random
  input gets through the first level on the base difficulty). Test touch with real touch events, as `test/duel-touch.test.mjs` does.

## Bar for look and difficulty

- The person wants high fidelity: "make them a bit more high fidelity". Use lighting with real falloff, rim light, soft shadows or
  contact shadows, reflections, layered particles, smooth animation with anticipation and follow-through, and dense, varied scenery.
  Scale all of it with `quality.level`. Computers on Balanced start at level 3 and phones at 2.
- Fun is the default and should be easy: a first-time player should win the first few races, matches or missions without retrying.
  Leave the challenge to Hard and Brutal.

- `npm run build` writes `games.html` in the top folder (the single file) and `docs/` (the iPhone version, for GitHub Pages).
- `npm run dev` writes `dist/dev.html`, which adds a "sandbox" reference game (`src/games/sandbox/`).
- `dist/dev.html#play=neon-apex` skips the menu and starts a game. Add `&difficulty=9` (1 to 9) or `&quality=saver`.
  In dev builds `window.__shell` exposes the running session: `__shell.session.instance`, `.step(n)` to
  advance n fixed steps with the loop stopped, `.press(action, on)`.

## Rules

- Plain ES modules, bundled by esbuild into ONE classic script. `three` 0.188.0 is available: `import * as THREE from 'three'`.
- No network, no fetch, no external files, no `eval`, no workers from URLs. Make art and sound in code.
  Small binaries may be imported (`import url from './x.webp'` gives a data: URL). Aim for under 1.5 MB per game.
- Everything original: names, characters, cars, places, music.
- Do not add your own `requestAnimationFrame` loop, key/touch/gamepad listeners, `AudioContext`, or `localStorage` use.

## Adding a game

    npm run new-game my-game "My Game"

makes `src/games/my-game/` with a small game that already runs. Every folder with an `info.js` is in the menu; no shared file needs editing.

`info.js` is what the menu shows, and the only part that loads with it: `title`, `kind`, `text`, `category` (see `CATEGORIES` in
`src/shell/catalog.js`), `players`, `orientation`, `order`, `ready`, and `art`, an SVG from the helpers in `src/shell/art-kit.js`.
`index.js` is the game. Its code doesn't run until someone plays it, so a long list of games costs the menu nothing.

- `players: { min: 2, max: 8, on: 'both' }`: leave `min` out if it can be played alone. `on: 'touch'` puts it under "With a friend" on touchscreens, `'computer'` on computers, `'both'` on both.
- `orientation: 'portrait'` or `'any'` changes which way a phone has to be held. The default is `'landscape'`.
- Two people on one touchscreen: give the control set `touches: true` and read `input.touches`, a list of every finger on the canvas:
  `{ id, x, y, startX, startY, fresh, up }` in CSS pixels. `fresh` is true for one update, and `up` is true for one update when it lifts, after which it leaves the list. Pausing empties the list without an `up`. A mouse counts as one finger.
  Handle drags this way rather than with your own listeners, so pausing and quick taps work. For taps on a map or board, a click
  handler on elements in `ctx.ui` is fine too.
- Two people with sticks and buttons on one touchscreen: `touch: { seats: [{ left, right }, { left, right }] }`, each seat written like
  a normal touch spec with its own action names. Each gets half the screen, side by side; add `facing: 'ends'` for a phone held
  upright between two people, where the far half is turned around and "up" on its stick is away from that player.
- `pause: 'side'` on a control set moves the pause button to the middle of the right edge. The default is the top right corner.
- Up to four controllers: `pad`, `pad2`, `pad3`, `pad4` on actions and axes. `input.padCount` says how many are connected.
- The version line shows by itself whenever the current control set has `ui: true`. In those sets `ctx.ui` ends above it, and `--sb` is 0 inside.

## A game module: `src/games/<id>/index.js`

```js
export default {
  id: 'neon-apex',               // folder name, save key. Never change it.
  saveVersion: 1,
  newSave() { return { cash: 0 } },          // plain JSON data
  migrate(data, fromVersion) { return data },// optional, called when an older save loads
  describe(data) { return 'Chapter 1, $0' }, // one short line for save slots, max 60 characters
  controls: { ... },                         // see Controls
  async create(ctx) { return instance },     // build the world; a loading screen shows meanwhile
}
```

### instance

```js
{
  update(dt)            // REQUIRED. Fixed step, dt is always 1/60. Game logic and input edges go here.
  render(alpha, frameDt)// REQUIRED. Once per drawn frame. alpha 0..1 interpolates between the last two updates.
  resize(view)          // REQUIRED. Also called once right after create.
  setQuality(q)         // REQUIRED. Quality changed live. Must be cheap and must not pop visibly if possible.
  pause() / resume()    // optional. The shell already stops the loop and suspends sound.
  beforeSave()          // optional. Copy live state into ctx.save.data. Called before every autosave.
  pauseItems()          // optional. [{ label: 'Restart race', run() {} }] added to the pause screen.
  destroy()             // REQUIRED. Dispose GPU resources, drop references. The shell frees the canvas and stops audio.
}
```

## ctx

| Member | What it is |
|---|---|
| `ctx.canvas` | A fresh, full-screen `<canvas>`. Create your WebGL or 2D context on it. |
| `ctx.ui` | A `<div>` over the canvas for HUD and in-game menus. `pointer-events: none`; elements with class `hit` (and buttons) take taps. Respect `var(--sl) --sr --st --sb` (safe-area insets). |
| `ctx.view` | `{ w, h, dpr, portrait }` in CSS pixels. `dpr` is already limited by quality. |
| `ctx.quality` | Current quality object, below. |
| `ctx.difficulty` | Nine steps from Fun to Brutal, which the player can change on the pause screen while your game runs. See "Difficulty". |
| `ctx.input` | Controls, below. |
| `ctx.audio` | Sound, below. |
| `ctx.save` | `{ data, commit() }`. |
| `ctx.settings` | Read-only: `reducedMotion`, `haptics`. Respect reducedMotion (no shake, no flashes). |
| `ctx.setControls(name)` | Switch control set, for example from `'menu'` to `'drive'`. |
| `ctx.toast(text)` | Short message at the top. |
| `ctx.requestPause()` | Open the pause screen. |
| `ctx.exit()` | Autosave and return to the menu. |

Helper for 3D: `import { createRenderer } from '../../core/gfx.js'` gives a configured
`THREE.WebGLRenderer`. Call `applyView(renderer, camera, ctx.view)` in `resize` and `setQuality`.

## Difficulty

The shell shows the control, in the menu and on the pause screen. Don't add your own.

- Tune a game at three points, Fun, Hard and Brutal, as a constant array of three rows, and read it with `ctx.difficulty.mix(ROWS)`. Numbers are filled in between (whole numbers stay whole if all three are); names and on/off values change with the tier.
- With three objects, `mix` gives one live object that follows every change. Keep the object, not copies of its values.
- `step` 1 to 9, `t` 0 to 2 in quarters, `level` 0, 1 or 2 (the last tier reached: use it for stars and records), `id`, `label`, `assist` 1 to 0, `reward` 1 to 2.25.
- `onChange(f)` runs `f(difficulty)` after a change, for anything that has to be rebuilt.
- Change how opponents behave, not only their stats.

## Progress: stars, scores, achievements, daily challenges

`src/games/<id>/progress.js`, imported by `info.js` as `progress`, describes them. Each `of` is a function that reads a number out of your save data, and must cope with an old save that lacks the field. The shell does the rest: the Progress screen, the signs during play, the daily pick, and syncing between devices.

```js
export default {
  stars: { max: 45, of: d => ..., text: 'How to earn them.' },
  scores: [{ id: 'cash', label: 'Most cash held', money: true, of: d => d.cash }], // the highest value ever seen is kept
  stats: [{ id: 'wins', label: 'Races won', of: d => d.wins }],
  goals: [{ id: 'five', title: 'Known in town', text: 'Win 5 events', of: d => d.wins, goal: 5 }], // achievements. Never reuse an id
  daily: [{ id: 'win2', text: 'Win 2 races', of: d => d.wins, goal: 2 }], // counts how much it rises today; best: true means reach it once
}
```

Everything is read when you call `ctx.save.commit()`, so keep running totals (games, wins, knockouts) in the save and commit after each round. Bigger must be better: a best lap time can't be a score. `npm test` checks each file.

## Quality

```js
{ tier: 'saver'|'balanced'|'max', fps: 30|60, level: 0|1|2|3, shadows: bool, reflections: bool, bloom: bool, particles: 0.3..1, drawDistance: 0.5..1 }
```

`level` is the detail to draw: 0 battery saver, 1 low, 2 normal, 3 full. On `balanced` the shell moves
`level` and `view.dpr` down when frames run late, and calls `setQuality` then `resize`. Do not measure frame rate yourself.
Budget at level 2 on an iPhone 12: under 150 draw calls, 200k triangles, no more than two full-screen passes.

## Controls

```js
controls: {
  sets: {
    drive: {
      actions: {                       // keys are KeyboardEvent.code, pad is a name from the list below
        gas:    { keys: ['ArrowUp', 'KeyW'],    pad: ['RT'] },
        brake:  { keys: ['ArrowDown', 'KeyS'],  pad: ['LT'] },
        nitro:  { keys: ['ShiftLeft', 'KeyN'],  pad: ['A'] },
      },
      axes: {
        steer: { neg: ['ArrowLeft', 'KeyA'], pos: ['ArrowRight', 'KeyD'], pad: 'LX' },
      },
      touch: {
        left:  { type: 'slider', x: 'steer' },            // or { type: 'stick', x: 'moveX', y: 'moveY' } or null
        right: [                                           // thumb arc, first is the largest and nearest
          { action: 'gas', label: 'Gas', size: 'l' },
          { action: 'brake', label: 'Brake' },
          { action: 'nitro', label: 'Nitro' },
        ],
      },
    },
    menu: { ui: true },                // DOM buttons in ctx.ui; arrows, d-pad and Enter move the focus
  },
  start: 'menu',
}
```

Pad names: `A B X Y LB RB LT RT BACK L3 R3 UP DOWN LEFT RIGHT`, axes `LX LY RX RY`. `Escape`, `KeyP` and pad START are the shell's pause.

- `input.down('gas')` true while held. `input.value('gas')` 0..1, analog triggers.
- `input.pressed('nitro')` / `input.released('nitro')` true for exactly one `update`.
- `input.axis('steer')` -1..1, dead zone applied. Y axes: up is -1.
- `input.device` is `'touch' | 'keys' | 'pad'`, the last one used. `input.hint('nitro')` gives a label such as `Shift`.
- `input.rumble(strength, ms)`, does nothing where not supported.
- Actions and axes may have a `label`, shown in the controls list on the pause screen.
- Camera: add `look: { x: 'lookX', y: 'lookY' }` to a set's `touch` for a drag area on the free right side (buttons stay on top), and
  `mouse: { x: 'lookX', y: 'lookY' }` to the set to capture the mouse on the first click. Declare both names in `axes` too
  (`lookX: { pad: 'RX' }`). Turn the camera by `input.drag('lookX')`, pixels since the last update, plus `input.axis('lookX')` as a
  rate only when `drag` is 0. `look: true` and `mouse: true` are short for those two names, and `input.look()` returns both drags as `{ x, y }`. With a captured mouse, `Mouse0` and `Mouse2` work as `keys`. Escape releases the mouse and pauses.
- Two players on one computer: prefix names in the same set (`p1Punch`, `p2Punch`) and use `pad2: ['A']`, `pad2` on axes, for the second controller.

## Sound

- `audio.play(name, { volume, rate, pan })` for shared sounds: `click back confirm error coin whoosh hit bighit explode jump land power countdown go win lose`.
- `audio.synth({ type, from, to, time, volume, attack, noise, filter, pan, rate })` for a one-off synthesized sound.
- `audio.ctx`, `audio.sfx`, `audio.music` are the AudioContext and two GainNodes for anything custom, such as an engine
  loop. Connect to a bus, never to `destination`. Stop your nodes in `destroy`.
- `audio.song({ bpm, bars, tracks: [{ wave, volume, filter, decay, notes: '16 steps per bar, space separated, - is rest' }], drums: { kick: 'x...x...', snare, hat } })`
  loops a song, crossfading from the previous one; `audio.song(null)` stops. `audio.intensity(0..1)` opens the music filter.

`audio.ctx` is null until the first tap or key press, so guard for it. In a session started from the menu it always exists.

## Everything has to fit

The owner plays on an iPhone, upright and sideways, and asked that nothing is ever cut off. After `npm run dev`:

- `npm run fit my-game` opens your game at phone, tablet-window and desktop sizes with the notch and home bar in place, presses its way through
  the menus, and lists text and buttons that are off the screen, cut off or covered by another button. It has to say `ok` before you ship.
  It can't read what is drawn on a canvas, so look at screenshots too: `SHOTS=1` puts them in `/tmp`.
- `test/fit.test.mjs` does the same for Arcadia's own menus, as part of `npm test`.
- The usual causes: a grid without `minmax(0, 1fr)` (one long line then widens the whole panel), padding that ignores `--st --sr --sb --sl`,
  and a sticky footer over a list. Put the list in its own scrolling box above the footer.

## Saves

`ctx.save.data` is your live save object: change it in place and call `ctx.save.commit()` at checkpoints
(race finished, item bought). It writes the autosave to the device at once, shows a small "Saved" sign, and syncs to GitHub within about 15 seconds; unchanged data is skipped.
Commit the moment something is earned, before any animation: players close the app early. Good checkpoints are the end of a race,
match or mission, a purchase or unlock, and in open worlds each safe spot reached.
The shell also calls `beforeSave()` and commits on pause, exit and when the app goes to the background.
Keep it plain JSON under 100 KB. Store progress, not a mid-race state: races and fights resume from the menu before the match.
Slots, names, sync, conflicts, export and import are all handled by the shell.
