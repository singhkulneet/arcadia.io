// Small element helpers. Text always goes in as text, never as markup.
export function el(spec, ...kids) {
  const [tag, ...cls] = spec.split('.')
  const e = document.createElement(tag || 'div')
  if (cls.length) e.className = cls.join(' ')
  e.append(...kids.flat(Infinity).filter(k => k != null && k !== false && k !== ''))
  return e
}
export function button(spec, onclick, ...kids) {
  const b = el('button.hit' + (spec ? '.' + spec : ''), ...kids)
  b.type = 'button'
  b.onclick = onclick
  return b
}
