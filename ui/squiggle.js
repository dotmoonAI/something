// A word as one line, in handwriting nobody has but it.
const HUMP = [[.12, -.86], [.42, -.98], [.52, -.12]], LOOP = [[.52, -.42], [.44, -.98], [.08, -.60], [.36, -.02], [.82, -.16]], TALL = [[.42, -1.15], [.40, -1.92], [.16, -1.45], [.26, -.12], [.58, -.06]], LOW = [[.44, -.88], [.08, -.55], [.42, -.10], [.50, .55], [.22, .88], [.14, .42], [.74, -.16]], DIP = [[.02, -.92], [.16, -.06], [.48, -.10], [.56, -.92], [.66, -.10]], ESS = [[.34, -1], [.5, -.42], [.18, -.04], [.62, -.2]];
const STROKES = { m: [...HUMP, ...HUMP.map(([x, y]) => [x + .52, y])], w: [...DIP, ...DIP.map(([x, y]) => [x + .56, y])], n: HUMP, r: [[.1, -.92], [.34, -.74], [.46, -.1]], u: DIP, v: DIP, i: [[.16, -.92], [.24, -.1]], s: ESS, x: ESS, z: [[.4, -.95], [.12, -.1], [.6, -.12]] };
for (const l of 'aoec') STROKES[l] = LOOP; for (const l of 'lbhktfd') STROKES[l] = TALL; for (const l of 'gyjpq') STROKES[l] = LOW;
const rnd = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
/** Its first letters. Other alphabets and numbers get letters of their own, always the same ones. */
const letters = word => [...word.normalize('NFD').toLowerCase()].filter(c => /[\p{L}\p{N}]/u.test(c)).slice(0, 3).map(c => STROKES[c] ? c : 'aglmyswnb'[c.codePointAt() % 9]);
export function squiggle(word) {
  let at = letters(word); if (!at.length) at = ['w'];
  const pts = [[-.3, -.1]]; let x = 0;
  for (const [i, l] of at.entries()) { const s = STROKES[l], k = .92 + rnd(i * 3.1 + l.charCodeAt()) * .28; for (const [a, b] of s) pts.push([x + a * k, b * (.92 + rnd(i + l.charCodeAt()) * .16)]); x += s.at(-1)[0] * k; }
  pts.push([x + .34, -.52]);
  const P = pts.map(([a, b]) => [a * 40, b * 40]), xs = P.map(p => p[0]), ys = P.map(p => p[1]); let d = `M${P[0].map(n => n.toFixed(1))}`;
  for (let i = 0; i < P.length - 1; i++) { const [a, b, c, e] = [P[i - 1] ?? P[i], P[i], P[i + 1], P[i + 2] ?? P[i + 1]], T = .19; d += `C${[b[0] + (c[0] - a[0]) * T, b[1] + (c[1] - a[1]) * T, c[0] - (e[0] - b[0]) * T, c[1] - (e[1] - b[1]) * T, ...c].map(n => n.toFixed(1))}`; }
  return { d, x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}
const NS = 'http://www.w3.org/2000/svg'; export const svg = (kind, a = {}, to) => { const e = document.createElementNS(NS, kind); for (const k in a) e.setAttribute(k, a[k]); to?.append(e); return e; };
/** The squiggle in a box of 62 by 48. `far` is how much of it is drawn. */
export function sign(word, color) {
  const s = squiggle(word), k = Math.min(62 / s.w, 48 / s.h), el = svg('svg', { viewBox: '0 0 62 48' }), p = svg('path', { d: s.d, stroke: color, 'stroke-width': 5 / k, pathLength: 1, transform: `translate(31 24) scale(${k}) translate(${-s.x - s.w / 2} ${-s.y - s.h / 2})` }, el);
  return { el, far(v) { p.setAttribute('stroke-dasharray', v >= 1 ? 'none' : `${v} 2`); el.style.opacity = v < .003 ? 0 : 1; } };
}
export const LOGO = 'M14 81C19 60 26 35 39 35C52 35 42 81 54 81C66 81 68 35 81 35C94 35 81 81 98 81C122 81 158 60 158 34C158 20 149 13 139 13C122 13 113 35 113 55C113 71 124 81 139 81C155 81 166 73 174 59';
