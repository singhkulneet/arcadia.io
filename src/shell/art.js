// The view from each window. Drawn once as SVG, so an idle menu costs nothing.
const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const svg = (id, defs, body) => `<svg viewBox="0 0 200 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`
const grad = (id, stops, attrs = 'x2="0" y2="1"') => `<linearGradient id="${id}" ${attrs}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`

function towers(r, { base, minH, maxH, minW, maxW, fill, lit, litColors }) {
  let out = '', x = -8
  while (x < 208) {
    const w = minW + r() * (maxW - minW), ht = minH + r() * (maxH - minH), y = base - ht
    out += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${(ht + 2).toFixed(1)}" fill="${fill}"/>`
    for (let wy = y + 5; wy < base - 5; wy += 6) for (let wx = x + 3; wx < x + w - 4; wx += 5)
      if (r() < lit) out += `<rect x="${wx.toFixed(1)}" y="${wy.toFixed(1)}" width="2.2" height="3" fill="${litColors[Math.floor(r() * litColors.length)]}"/>`
    x += w + r() * 3
  }
  return out
}

function neonApex() {
  const r = rnd(11)
  let rain = ''
  for (let i = 0; i < 46; i++) { const x = r() * 220, y = r() * 270, l = 7 + r() * 13; rain += `M${x.toFixed(1)} ${y.toFixed(1)}l${(-l * 0.18).toFixed(1)} ${l.toFixed(1)}` }
  return svg('na', grad('na1', [[0, '#0a1024'], [0.7, '#1c2f5c'], [1, '#e8506a']]) + grad('na2', [[0, '#2b3350'], [1, '#090c16']]) + grad('na3', [[0, '#ff4d5e', 0], [1, '#ff4d5e']]) + grad('na4', [[0, '#7fe9ff', 0], [1, '#e9fbff']]),
    `<rect width="200" height="150" fill="url(#na1)"/>${towers(r, { base: 146, minH: 34, maxH: 112, minW: 15, maxW: 27, fill: '#0c1328', lit: 0.32, litColors: ['#ffd27a', '#7fe9ff', '#ff7d8f'] })}
    <rect y="144" width="200" height="136" fill="url(#na2)"/>
    <path d="M98 144 L-60 280 H260 L102 144Z" fill="#141a2b"/>
    <path d="M100 146 L86 280 H114Z" fill="#ffd27a" opacity=".18"/>
    <path d="M99 146 L40 280 H54Z M99 148 L62 280 H70Z" fill="url(#na3)"/>
    <path d="M101 146 L166 280 H182Z M101 148 L146 280 H153Z" fill="url(#na4)"/>
    <path d="M50 232 q3 -13 12 -15 l9 -10 q16 -4 32 0 l9 10 q9 2 12 15 v15 h-9 v6 h-13 v-6 h-30 v6 h-13 v-6 h-9Z" fill="#0b0f1c" stroke="#39476e" stroke-width="1"/>
    <path d="M73 216 l6 -7 q9 -2 17 0 l6 7Z" fill="#2f4575"/>
    <path d="M54 231 h20 v5 h-20Z M100 231 h20 v5 h-20Z" fill="#ff4d5e"/><path d="M50 249 h74 l14 31 H36Z" fill="#ff4d5e" opacity=".16"/>
    <path d="${rain}" stroke="#bfe6ff" stroke-width=".8" opacity=".5" fill="none"/>`)
}

function ironCircuit() {
  const spark = 'M100 118 l-9 21 11 -4 -13 26 24 -31 -12 3 13 -17Z'
  const fighter = (flip, c, rim) => `<g transform="${flip ? 'translate(200 0) scale(-1 1)' : ''}"><path d="M44 262 l9 -42 -5 -30 q-3 -23 13 -30 l4 -5 q-6 -15 6 -18 q12 0 10 14 l-3 8 q8 4 11 11 l15 -5 q8 -1 8 6 q-1 6 -9 7 l-19 4 q-5 1 -7 -3 l-2 21 14 20 q4 7 2 15 l-7 27 h-13 l5 -27 -15 -18 -9 20 1 25Z" fill="${c}" stroke="${rim}" stroke-width="1.6" stroke-linejoin="round"/></g>`
  return svg('ic', grad('ic1', [[0, '#1d1410'], [0.55, '#6d2a14'], [1, '#f08a35']]) + `<radialGradient id="ic2"><stop offset="0" stop-color="#fff6d8"/><stop offset=".35" stop-color="#ffd35c" stop-opacity=".75"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient>`,
    `<rect width="200" height="280" fill="url(#ic1)"/>
    <path d="M30 0 L4 240 H70Z M170 0 L130 240 H196Z" fill="#ffd9a0" opacity=".09"/>
    <path d="M0 58 H200 M0 70 H200" stroke="#2a1009" stroke-width="5"/><path d="M22 58 v190 M178 58 v190" stroke="#2a1009" stroke-width="9"/>
    <g fill="#3a160b">${Array.from({ length: 14 }, (_, i) => `<circle cx="${i * 16 - 4}" cy="${198 - (i % 3) * 5}" r="9"/>`).join('')}</g><rect y="198" width="200" height="50" fill="#3a160b"/>
    <path d="M0 246 H200 V280 H0Z" fill="#1a0b07"/><path d="M0 246 H200" stroke="#ffb14a" stroke-width="2"/>
    <circle cx="100" cy="150" r="56" fill="url(#ic2)"/>${fighter(false, '#101c33', '#74d8ff')}${fighter(true, '#36100d', '#ffb14a')}<path d="${spark}" fill="#fffbe9"/>`)
}

function ruckusIsles() {
  const isle = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-44 0 q8 26 24 32 l8 22 11 -13 7 9 9 -20 q20 -8 29 -30Z" fill="#8a5a3c"/><path d="M-20 32 l8 22 11 -13 7 9 9 -20 -14 -14Z" fill="#6d432c"/><path d="M-48 1 q2 -11 14 -10 q34 -5 68 0 q12 0 14 9 q-8 9 -17 4 q-9 9 -20 2 q-10 9 -22 0 q-11 7 -20 0 q-10 5 -17 -5Z" fill="#53c26b"/><path d="M-44 -4 q40 -9 86 -1" stroke="#a6ec8a" stroke-width="3" fill="none" stroke-linecap="round"/></g>`
  const cloud = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0 q2 -13 15 -11 q8 -14 23 -5 q14 -3 15 9 q9 2 6 9 H2 q-6 0 -2 -2Z" fill="#fff" opacity=".88"/>`
  const pal = (x, y, c, face) => `<g transform="translate(${x} ${y})"><path d="M-10 0 q-3 -21 10 -21 q13 0 10 21Z" fill="${c}"/><circle cx="${face * 3 - 3}" cy="-12" r="1.9" fill="#20233a"/><circle cx="${face * 3 + 3}" cy="-12" r="1.9" fill="#20233a"/><path d="M-9 -4 l-7 -7 M9 -4 l7 -8" stroke="${c}" stroke-width="4.5" stroke-linecap="round"/></g>`
  return svg('ri', grad('ri1', [[0, '#2f9fe8'], [0.65, '#9fe2f5'], [1, '#fff0c4']]),
    `<rect width="200" height="280" fill="url(#ri1)"/><circle cx="158" cy="52" r="20" fill="#fff6cf"/>
    ${cloud(8, 66, 1)}${cloud(126, 108, 0.8)}${cloud(-14, 236, 1.6)}${cloud(108, 262, 1.7)}
    ${isle(48, 122, 0.6)}${isle(156, 152, 0.62)}${isle(98, 196, 1.28)}
    ${pal(70, 185, '#ff7a59', 1)}${pal(122, 185, '#7a5cff', -1)}${pal(156, 147, '#ffcb3d', -1)}
    <g transform="translate(46 74) rotate(-28)">${pal(0, 0, '#ff5fa2', 1)}</g><path d="M62 98 q-3 12 4 26 M55 100 q-6 10 -3 21" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/>`)
}

function skytether() {
  const r = rnd(29)
  return svg('st', grad('st1', [[0, '#0e3b52'], [0.5, '#2f8d8f'], [1, '#f7d79a']]) + grad('st2', [[0, '#f4fff2'], [1, '#9dffce']]),
    `<rect width="200" height="280" fill="url(#st1)"/><circle cx="136" cy="196" r="30" fill="#fff3cf" opacity=".8"/>
    <g opacity=".45">${towers(r, { base: 282, minH: 70, maxH: 150, minW: 17, maxW: 30, fill: '#2b6f78', lit: 0, litColors: ['#fff'] })}</g>
    <path d="M-4 280 V40 l26 -12 24 12 V280Z" fill="#0b2a3a"/><path d="M46 40 l10 8 V280 H46Z" fill="#061a26"/>
    <path d="M164 280 V92 h12 v-38 h5 v38 h26 V280Z" fill="#0b2a3a"/><path d="M164 92 l-9 7 V280 h9Z" fill="#061a26"/>
    ${Array.from({ length: 58 }, () => { const right = r() < 0.4, x = right ? 168 + Math.floor(r() * 5) * 7 : 2 + Math.floor(r() * 6) * 7, y = (right ? 100 : 48) + Math.floor(r() * 20) * 9; return `<rect x="${x}" y="${y}" width="3.4" height="5" fill="#ffdf94" opacity="${(0.35 + r() * 0.6).toFixed(2)}"/>` }).join('')}
    <path d="M172 56 Q120 78 104 128" stroke="url(#st2)" stroke-width="2.6" fill="none"/><path d="M172 56 Q120 78 104 128" stroke="#9dffce" stroke-width="8" opacity=".22" fill="none"/>
    <g transform="translate(98 142) rotate(28)"><path d="M3 -16 L6 -6 M0 -4 L-3 14 M-3 14 l-9 11 -10 1 M-3 14 l6 12 -5 10" stroke="#101c2c" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M0 -2 l-14 5 -5 -9" stroke="#101c2c" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="-4" cy="-11" r="6.4" fill="#101c2c"/><path d="M-9.4 -12.5 h7" stroke="#9dffce" stroke-width="2.6" stroke-linecap="round"/><path d="M-1 -4 q-17 -2 -28 10 q15 -3 26 2Z" fill="#ff6b4a"/></g>`)
}

function saltwaterCity() {
  const palm = (x, y, s, f = 1) => `<g transform="translate(${x} ${y}) scale(${s * f} ${s})"><path d="M0 0 q-9 -48 5 -96" stroke="#3a1838" stroke-width="6" fill="none" stroke-linecap="round"/>${[[-38, -4, -20, -24], [-30, 20, -24, -10], [38, 2, 20, -24], [28, 24, 24, -8], [-8, -26, -12, -18], [22, -22, 8, -20]].map(([a, b, c, d]) => `<path d="M5 -96 q${c} ${d} ${a} ${b} q${-a * 0.3} ${-b * 0.2 - 8} ${-a} ${-b}Z" fill="#3a1838"/>`).join('')}</g>`
  return svg('sc', grad('sc1', [[0, '#51348f'], [0.45, '#f0628a'], [1, '#ffc46b']]) + grad('sc2', [[0, '#ffb06b'], [0.4, '#c8568c'], [1, '#38306f']]),
    `<rect width="200" height="172" fill="url(#sc1)"/><circle cx="104" cy="150" r="42" fill="#ffe59a"/>
    <path d="M0 172 V140 h13 v-19 h16 v31 h8 v-44 h15 v40 h9 v24Z M200 172 v-46 h-14 v18 h-9 v-37 h-15 v48 h-9 v17Z" fill="#6d2f6e"/>
    <path d="M40 104 v-9 M169 107 v-10" stroke="#6d2f6e" stroke-width="2"/>
    <rect y="172" width="200" height="60" fill="url(#sc2)"/><path d="M76 178 h56 M66 186 h70 M84 194 h44 M74 203 h52 M92 212 h26" stroke="#ffe59a" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>
    <path d="M0 226 Q90 212 200 230 V280 H0Z" fill="#f2b98a"/><path d="M0 248 Q100 236 200 250 V280 H0Z" fill="#41305a"/><path d="M0 263 h26 m18 0 h26 m18 0 h26 m18 0 h26 m18 0 h26" stroke="#ffc46b" stroke-width="2.4"/>
    <path d="M66 254 q2 -9 13 -10 l13 -1 9 -10 h17 q3 0 4 3 l3 8 13 2 q6 1 6 8 v3 H66Z" fill="#23c3b8"/><path d="M103 235 l-7 8 h18 v-8Z" fill="#fff" opacity=".65"/><circle cx="82" cy="257" r="7" fill="#1d1430"/><circle cx="130" cy="257" r="7" fill="#1d1430"/><circle cx="82" cy="257" r="2.6" fill="#e9d9ff"/><circle cx="130" cy="257" r="2.6" fill="#e9d9ff"/>
    ${palm(26, 252, 1.25)}${palm(182, 246, 0.95, -1)}`)
}

export const art = { 'neon-apex': neonApex, 'iron-circuit': ironCircuit, 'ruckus-isles': ruckusIsles, skytether, 'saltwater-city': saltwaterCity }
