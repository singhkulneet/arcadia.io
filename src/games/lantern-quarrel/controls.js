// Who presses what. One person gets the whole keyboard; two split it; a third and fourth need controllers.
import { noCommand } from './sim.js'

const PADS = ['pad', 'pad2', 'pad3', 'pad4']

function seatControls(n, keys) {
  const k = keys || { left: [], right: [], up: [], down: [], jump: [], loose: [], dash: [] }
  const pad = names => ({ [PADS[n - 1]]: names })
  return {
    actions: {
      [`p${n}Jump`]: { label: `P${n} jump`, keys: k.jump, ...pad(['A']) },
      [`p${n}Loose`]: { label: `P${n} shoot (hold to draw)`, keys: k.loose, ...pad(['X', 'RT']) },
      [`p${n}Dash`]: { label: `P${n} dash and catch`, keys: k.dash, ...pad(['B', 'RB', 'LB']) },
      [`p${n}L`]: { label: `P${n} left`, ...pad(['LEFT']) }, [`p${n}R`]: { label: `P${n} right`, ...pad(['RIGHT']) },
      [`p${n}U`]: { label: `P${n} aim up`, ...pad(['UP']) }, [`p${n}D`]: { label: `P${n} aim down`, ...pad(['DOWN']) },
    },
    axes: {
      [`p${n}X`]: { label: `P${n} move`, neg: k.left, pos: k.right, [PADS[n - 1]]: 'LX' },
      [`p${n}Y`]: { label: `P${n} aim`, neg: k.up, pos: k.down, [PADS[n - 1]]: 'LY' },
    },
  }
}

const SOLO = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], jump: ['Space', 'KeyZ'], loose: ['KeyJ', 'KeyX'], dash: ['KeyK', 'KeyC', 'ShiftLeft'] }
const LEFT = { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], jump: ['KeyF', 'Space'], loose: ['KeyG'], dash: ['KeyH'] }
const RIGHT = { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], jump: ['Comma', 'Numpad1'], loose: ['Period', 'Numpad2'], dash: ['Slash', 'Numpad3'] }

const touchFor = n => ({
  left: { type: 'stick', x: `p${n}X`, y: `p${n}Y` },
  right: [{ action: `p${n}Loose`, label: 'Shoot', size: 'l' }, { action: `p${n}Jump`, label: 'Jump' }, { action: `p${n}Dash`, label: 'Dash', size: 's' }],
})

function set(keyMaps, touch) {
  const out = { actions: {}, axes: {}, touch }
  for (let n = 1; n <= 4; n++) { const s = seatControls(n, keyMaps[n - 1]); Object.assign(out.actions, s.actions); Object.assign(out.axes, s.axes) }
  return out
}

export const CONTROLS = {
  sets: {
    menu: { ui: true },
    solo: set([SOLO], touchFor(1)),
    shared: set([LEFT, RIGHT], { seats: [touchFor(1), touchFor(2)] }),
  },
  start: 'menu',
}

const sign = v => (v > 0.35 ? 1 : v < -0.35 ? -1 : 0)
export function readCommand(input, seat) {
  const n = seat + 1, cmd = noCommand()
  const x = input.axis(`p${n}X`) + (input.down(`p${n}R`) ? 1 : 0) - (input.down(`p${n}L`) ? 1 : 0)
  const y = input.axis(`p${n}Y`) + (input.down(`p${n}D`) ? 1 : 0) - (input.down(`p${n}U`) ? 1 : 0)
  cmd.x = Math.max(-1, Math.min(1, x)); cmd.y = Math.max(-1, Math.min(1, y))
  // a thumb rarely holds perfectly level: small tilts walk without aiming up or down
  if (Math.abs(cmd.y) < 0.35 * Math.abs(cmd.x) || !sign(cmd.y) && sign(cmd.x)) cmd.y = 0
  cmd.jump = input.down(`p${n}Jump`); cmd.jumpPressed = input.pressed(`p${n}Jump`)
  cmd.loose = input.down(`p${n}Loose`) || input.pressed(`p${n}Loose`); cmd.looseReleased = input.released(`p${n}Loose`)
  cmd.dashPressed = input.pressed(`p${n}Dash`)
  return cmd
}
