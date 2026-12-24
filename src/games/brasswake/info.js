// What the menu shows. It loads with the menu, so keep the game itself out of here.
import { svg, grad, rnd } from '../../shell/art-kit.js'
import progress from './progress.js'

function art() {
  const r = rnd(42)
  const boxes = Array.from({ length: 9 }, (_, i) => { const x = -10 + i * 25 + r() * 6, h = 26 + Math.floor(r() * 3) * 22, c = ['#7a2f22', '#24506f', '#2f5f44', '#8a6a22'][i % 4]; return `<rect x="${x.toFixed(0)}" y="${178 - h}" width="24" height="${h}" fill="${c}"/><path d="M${x.toFixed(0)} ${178 - h + 22} h24 M${x.toFixed(0)} ${178 - h + 44} h24" stroke="#0b0d12" stroke-width="1.5" opacity=".6"/>` }).join('')
  const sparks = Array.from({ length: 14 }, () => `<circle cx="${(118 + r() * 70).toFixed(0)}" cy="${(96 + r() * 60).toFixed(0)}" r="${(0.6 + r() * 1.4).toFixed(1)}" fill="#ffd27a"/>`).join('')
  return svg('bw', grad('bw1', [[0, '#1b2147'], [0.45, '#a1492f'], [0.72, '#ffb86a'], [1, '#2a1a16']]) + grad('bw2', [[0, '#1a1410'], [1, '#07080b']]) +
    '<radialGradient id="bw3"><stop offset="0" stop-color="#fff6d8"/><stop offset=".25" stop-color="#ffc46a"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient>',
    `<rect width="200" height="280" fill="url(#bw1)"/>
    <circle cx="150" cy="150" r="46" fill="url(#bw3)" opacity=".75"/>
    <path d="M0 96 H200 V104 H0Z M96 30 H106 V180 H96Z" fill="#12151c" opacity=".85"/><path d="M60 96 L101 34 L142 96" fill="none" stroke="#12151c" stroke-width="3" opacity=".85"/>
    ${boxes}
    <path d="M0 178 H200 V280 H0Z" fill="url(#bw2)"/>
    <path d="M200 118 L92 146" stroke="#ffe9a8" stroke-width="2" opacity=".9"/><path d="M200 150 L60 162" stroke="#ffe9a8" stroke-width="1.4" opacity=".6"/><path d="M0 84 L74 132" stroke="#ffe9a8" stroke-width="1.4" opacity=".55"/>
    ${sparks}
    <g fill="#0a0b0f">
      <path d="M52 280 L46 214 Q40 188 52 172 L48 158 Q46 138 62 134 Q80 132 82 150 L80 164 Q98 170 102 190 L116 186 L160 172 L163 180 L120 198 L108 214 L96 216 L100 280Z"/>
      <path d="M58 140 Q64 124 80 130 L88 140 L84 146 L60 148Z"/>
      <path d="M96 182 L166 160 L170 170 L100 196Z"/><path d="M128 178 L134 198 L142 196 L138 174Z"/><path d="M160 158 L192 148 L193 152 L162 164Z"/>
    </g>
    <path d="M192 148 l8 -6 l-3 8 l7 2 l-8 3Z" fill="#fff1b8"/>
    <path d="M58 140 Q64 124 80 130 L88 140" fill="none" stroke="#ff9a5c" stroke-width="1.5" opacity=".7"/><path d="M102 190 L116 186 L160 172" fill="none" stroke="#ff9a5c" stroke-width="1.2" opacity=".6"/>
    <text x="100" y="262" text-anchor="middle" font-family="B612, sans-serif" font-size="25" font-weight="900" font-style="italic" fill="#ffd27a" stroke="#0a0b0f" stroke-width=".8" letter-spacing="1">BRASSWAKE</text>`)
}

export default {
  id: 'brasswake',
  title: 'Brasswake',
  kind: 'First-person shooter',
  text: 'Squad gunfights in first person: team deathmatch, free-for-all and capture the flag against computer soldiers, and Deadwake, where the dead come in waves. Twenty guns, four maps.',
  category: 'action',
  players: { max: 1 },
  orientation: 'landscape',
  order: 52,
  ready: true,
  progress,
  art,
}
