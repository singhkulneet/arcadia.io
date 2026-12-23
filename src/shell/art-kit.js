// Helpers for a game's menu picture: one SVG, 200 by 280, drawn once so an idle menu costs nothing.
/** Seeded random numbers, so a picture looks the same every time. */
export const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647
/** id only labels the picture; prefix gradient ids with something unique to your game. */
export const svg = (id, defs, body) => `<svg viewBox="0 0 200 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`
export const grad = (id, stops, attrs = 'x2="0" y2="1"') => `<linearGradient id="${id}" ${attrs}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`

export function towers(r, { base, minH, maxH, minW, maxW, fill, lit, litColors }) {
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
