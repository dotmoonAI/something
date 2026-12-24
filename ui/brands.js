// Companies you write about get their own colors, and their logo beside them. Black doesn't count as a color.
// The colors are only painted over the words, and the logo is nothing to a file: your note stays plain text.
import { svg } from './squiggle.js';
const names = new Map(), paints = new Map(), rules = new CSSStyleSheet(), can = 'highlights' in (window.CSS ?? {}) && 'adoptedStyleSheets' in document; let most = 1;
const key = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/’/g, "'"), WORD = /[\p{L}\p{N}\p{M}][\p{L}\p{N}\p{M}+&'’.!]*/gu;
/** Black, white and grey are not colors. */
const real = c => { const [r, g, b] = [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)); return Math.max(r, g, b) - Math.min(r, g, b) > 28; };
export async function brands() {
  if (!can) return; document.adoptedStyleSheets = [...document.adoptedStyleSheets, rules];
  // Ours first. They're black and white, so part of the name goes grey. Something isn't in it: people write that word all day.
  for (const file of ['ours.txt', 'logos.txt']) for (const line of (await (await fetch(file)).text()).split('\n')) { const [name, strict, colors, art] = line.split('\t'); if (!art && !colors || names.has(key(name))) continue; names.set(key(name), { name, id: key(name), strict: +strict, grey: /^\d-\d$/.test(colors) && [...colors].filter(c => c !== '-').map(Number), colors: colors.split(' ').filter(c => c.length === 6 && real(c)), art }); most = Math.max(most, name.split(/[\s-]+/).length); }
}
/** Bright enough for a dark page, or dark enough for a bright one. Older Android can't work that out in a style, so there the color is mixed. */
const knows = CSS.supports('color', 'oklch(from #fff l c h)'), shade = (color, dark) => { if (knows) return `oklch(from #${color} ${dark ? 'max(l, .66)' : 'min(l, .46)'} c h)`; const [r, g, b] = [0, 2, 4].map(i => (parseInt(color.slice(i, i + 2), 16) / 255) ** 2.2), l = (.2126 * r + .7152 * g + .0722 * b) ** (1 / 3), k = dark ? (.66 - l) / (1 - l) : (l - .46) / l; return k > 0 ? `color-mix(in oklab, #${color}, ${dark ? '#fff' : '#000'} ${Math.round(k * 100)}%)` : `#${color}`; };
/** One paint for the dark page and one for bright paper, so it can always be read. */
function paint(color, dark) { const id = `b${color}${dark ? 'd' : 'p'}`; let p = paints.get(id); if (!p) { p = new Highlight(); paints.set(id, p); CSS.highlights.set(id, p); rules.insertRule(`::highlight(${id}) { color: ${color === 'moon' ? dark ? '#9d9da6' : '#00000080' : shade(color, dark)}; }`, rules.cssRules.length); } return p; }
/** Every company in this text: where it begins, where it ends, and which one. */
export function found(text) {
  const all = [...text.matchAll(WORD)].map(m => { const t = names.has(key(m[0])) ? m[0] : m[0].replace(/['’]s$|[.'’&]+$/u, ''); return { a: m.index, b: m.index + t.length }; }), out = [];
  for (let i = 0; i < all.length; i++) for (let n = Math.min(most, all.length - i); n > 0; n--) { const a = all[i].a, b = all[i + n - 1].b, said = text.slice(a, b); if (n > 1 && /[^\S ]|[,.;:!?]\s/.test(said)) continue; const one = names.get(key(said)) ?? names.get(key(said).replace(/!$/, '')); if (!one || one.strict && said !== one.name && said !== one.name.toUpperCase()) continue; out.push({ a, b, one }); i += n - 1; break; }
  return out;
}
/** Black in a logo would be gone on the black page. Only black and white: they change places. */
const night = art => { const dark = /#0{3,6}\b|#(?:[01][0-9a-f]){3}\b/gi, plain = !/#(?!(?:[01][0-9a-f]){3}\b|[ef][ef][ef]\b|(?:[ef][0-9a-f]){3}\b|0{3}\b)[0-9a-f]{3,6}\b/i.test(art), white = /#(?:fff(?:fff)?)\b/i.test(art), bare = !/fill=/.test(art); if (bare) return art.replace('<svg ', '<svg fill="#fff" '); if (!plain) return white ? art : art.replace(dark, '#fff'); return art.replace(/#(?:fff(?:fff)?)\b|#0{3,6}\b|#(?:[01][0-9a-f]){3}\b/gi, c => /^#f/i.test(c) ? '#000' : '#fff'); };
function logo({ art, id, colors }, dark) {
  const e = document.createElement('i'); e.className = 'logo'; e.contentEditable = 'false'; e.dataset.logo = id; e.dataset.dark = dark; e.setAttribute('aria-hidden', 'true');
  if (art[0] === '<') { const i = new Image(); i.draggable = false; i.alt = ''; i.src = 'data:image/svg+xml,' + encodeURIComponent(dark ? night(art) : art); e.append(i); return e; }
  const s = svg('svg', { viewBox: '0 0 24 24' }, e); for (const part of art.split('|')) { const at = part.indexOf(':'), c = part.slice(0, at), own = !c && colors[0]; svg('path', { d: part.slice(at + 1), ...(c && { fill: '#' + c }), ...(own && { class: 'own', style: `--b:#${own}` }) }, s); } return e;
}
/** Looks through one part of a sheet. A word you are still writing gets its colors now, and its logo when you are done with it. */
export function brand(part, dark, was = [], busy = false) {
  for (const [p, r] of was) p.delete(r); if (!names.size) return []; const now = [], sel = getSelection(), here = part.contains(sel.focusNode) ? sel.focusNode : null, keep = new Set();
  for (let node of [...part.childNodes]) {
    if (node.nodeType !== 3) continue;
    for (const { a, b, one } of found(node.data).reverse()) {
      const letters = one.grey ? [['moon', ...one.grey]] : one.colors.map((c, i, l) => [c, Math.round((b - a) * i / l.length), Math.round((b - a) * (i + 1) / l.length)]), writing = here === node && (busy || sel.focusOffset > a && sel.focusOffset <= b);
      let word = node, from = a;
      if (!writing || a === 0 && node.previousSibling?.dataset?.logo === one.id) { if (a > 0) { word = node.splitText(a); from = 0; } let l = word.previousSibling; if (one.art) { if (l?.dataset?.logo !== one.id) { l = logo(one, dark); part.insertBefore(l, word); if (here) l.classList.add('new'); } else if (l.dataset.dark !== String(dark)) { const n = logo(one, dark); l.replaceWith(n); l = n; } keep.add(l); } }
      for (const [c, x, y] of letters) { if (y <= x) continue; const r = new Range(); r.setStart(word, from + x); r.setEnd(word, from + y); const p = paint(c, dark); p.add(r); now.push([p, r]); }
    }
  }
  for (const l of part.querySelectorAll('.logo')) if (!keep.has(l)) l.remove(); return now;
}
