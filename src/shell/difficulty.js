import { h } from './dom.js'
import { difficultyFor, setDifficulty } from '../core/settings.js'
import { STEPS, TIERS, stepLabel, stepNote } from '../core/difficulty.js'
import { audio } from '../core/audio.js'

/** The nine-step control in the menu and on the pause screen. */
export function difficultyControl(id) {
  const name = h('b'), note = h('p.dimtext')
  const range = h('input', { type: 'range', min: 1, max: STEPS, step: 1, 'aria-label': 'Difficulty', oninput: () => pick(+range.value) })
  const less = h('button', { 'aria-label': 'Easier', onclick: () => pick(difficultyFor(id) - 1) }, '−')
  const more = h('button', { 'aria-label': 'Harder', onclick: () => pick(difficultyFor(id) + 1) }, '+')
  const draw = () => {
    const step = difficultyFor(id)
    range.value = step; name.textContent = stepLabel(step); note.textContent = stepNote(step)
    range.setAttribute('aria-valuetext', stepLabel(step))
  }
  const pick = step => {
    step = Math.min(STEPS, Math.max(1, step))
    if (step === difficultyFor(id)) return
    audio.play('click'); setDifficulty(id, step); draw()
  }
  draw()
  return h('div.difficulty', h('div.dhead', h('span', 'Difficulty'), name),
    h('div.dial', less, h('div.track', range, h('div.ticks', { 'aria-hidden': 'true' }, TIERS.map(t => h('span', t.label)))), more), note)
}
