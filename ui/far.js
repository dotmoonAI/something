// The settings: your own page, seen from further away. You touch what you want to change, and it changes right there.
// What isn't on the page is a drawing under it, made of one line.
import { Body, clamp, each, still, tween } from './spring.js';
import { COLORS } from './note.js';
import { LOGO, svg } from './squiggle.js';
import { say } from './say.js';

export const DRAWN = {
  pages: ['M20 9H44Q51 9 51 16V48Q51 55 44 55H20Q13 55 13 48V16Q13 9 20 9Z'], pile: ['M12 23L35 10Q40 8 43 13L55 34Q57 39 52 42L30 55Q25 57 22 52L10 31Q8 26 12 23Z', 'M8 42Q5 47 9 51L17 57'], days: ['M14 9H50Q54 9 54 13V20Q54 24 50 24H14Q10 24 10 20V13Q10 9 14 9Z', 'M10 34H54', 'M10 45H54', 'M10 56H38'],
  me: [LOGO], chain: ['M31 20L37 14A11.500 11.500 0 0 1 53 30L47 36', 'M33 44L27 50A11.500 11.500 0 0 1 11 34L17 28', 'M26 38L38 26'], folder: ['M9 19Q9 13 15 13H24Q27 13 29 16L32 20H49Q55 20 55 26V45Q55 51 49 51H15Q9 51 9 45Z'], photo: ['M16 11H48Q54 11 54 17V47Q54 53 48 53H16Q10 53 10 47V17Q10 11 16 11Z', 'M11 46L24 32L35 43L41 37L53 47', 'M40 23h.01'], dotmoon: ['M53 38A23 23 0 1 1 26 11A19 19 0 0 0 53 38Z', 'M46 14h.01'], you: ['M32 10A11 11 0 1 1 31.900 10', 'M12 55C14 42 22 38 32 38C42 38 50 42 52 55'],
  phone: ['M22 7H42Q48 7 48 13V51Q48 57 42 57H22Q16 57 16 51V13Q16 7 22 7Z', 'M29 48H35'], computer: ['M14 11H50Q56 11 56 17V37Q56 43 50 43H14Q8 43 8 37V17Q8 11 14 11Z', 'M22 54H42'], gif: ['M32 9A23 23 0 1 1 31.900 9', 'M24 26h.01', 'M40 26h.01', 'M21 38Q32 50 43 38'],
};
/** `page` lends what the page is made of, `parts` says what everything is called and does. */
export function far({ box, page, parts, signs, low, hub, end }) {
  const cap = document.createElement('div'), row = document.createElement('div'); cap.id = 'cap'; row.id = 'signs'; cap.setAttribute('role', 'status'); box.append(cap, row, low); document.body.classList.add('far');
  const { wall, desk, side } = page, S = {}; const sheet = page.sheet?.(); let at = null;
  const fit = () => { const W = innerWidth, H = innerHeight, s = Math.min(W < 700 ? .66 : .72, (H - 318) / H); return { s, x: W * (1 - s) / 2, y: Math.max(40, (H - 276 - H * s) / 2 + 14) }; };
  const move = new Body({ x: 0, y: 0, s: 1, r: 0, b: 0 }, ({ x, y, s, r, b }) => { const z = s * (1 + b), t = s === 1 && !r && !b ? '' : `translate(${x - innerWidth * s * b / 2}px,${y - innerHeight * s * b / 2}px) scale(${z})`; hub.scale = t ? z : 1; for (const e of [wall, desk]) { e.style.transform = t; e.style.borderRadius = r > .1 ? r / z + 'px' : ''; } side.style.transform = t; });
  move.at.s = move.to.s = 1; const stand = () => { const { s, x, y } = fit(); move.go({ s, x, y, r: innerWidth < 700 ? 40 : 54, b: 0 }, { stiff: 170, loose: .82 }); cap.style.top = y + innerHeight * s + 22 + 'px'; }; stand(); addEventListener('resize', stand); S.move = move;
  // ---- the cursor and the grey words stay on the page, though nobody is writing
  const grey = document.createElement('div'); grey.id = 'grey'; grey.className = 'posed'; grey.textContent = say('and this is what comes next');
  /** Where the words end. If that is far below, or nobody was writing, then after the name: there is always room. */
  function spot(s) { const r = s.rect(s.body), b = wall.getBoundingClientRect(); if (!s.body.textContent.trim() || s.body.contains(getSelection().focusNode) && r.y > b.top && r.y < b.bottom - r.h) return r; const all = document.createRange(); all.selectNodeContents(s.name); const n = [...all.getClientRects()].at(-1) ?? s.name.getBoundingClientRect(); return { x: n.right + r.h * hub.scale * .4, y: n.top + n.height * .56, h: r.h }; }
  function pose() { const s = page.sheet?.(); if (!s || !page.writing()) { grey.remove(); return; } const el = s.el.getBoundingClientRect(), b = s.in.getBoundingClientRect(), r = spot(s), k = hub.scale, css = getComputedStyle(s.body); s.cur.style.display = ''; s.where.put({ x: (r.x - el.left) / k, y: (r.y - el.top) / k, h: r.h }); Object.assign(grey.style, { left: (r.x - b.left) / k + r.h * .3 + 'px', top: (r.y - b.top) / k - parseFloat(css.lineHeight) / 2 + 'px', fontSize: css.fontSize }); grey.classList.toggle('off', !page.greyOn()); if (grey.parentNode !== s.in) s.in.append(grey); }
  let until = 0, posing; const follow = ms => { until = performance.now() + ms; posing ??= each(now => { pose(); if (now > until) { posing = null; return false; } }); }; if (sheet) follow(700);
  // ---- what is under the hand
  const rect = e => e?.isConnected ? e.getBoundingClientRect() : null, near = (r, x, y, m = 0) => r && r.width + r.height && x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m;
  function under(x, y) {
    const r = wall.getBoundingClientRect(); if (!near(r, x, y)) return null; const s = page.sheet?.(); if (s && page.writing()) { if (near(rect(s.line), x, y, 12)) return 'cursor'; if (near(rect(grey), x, y, 5)) return 'grey'; }
    if (x < r.left + side.offsetWidth * hub.scale * .92) return 'side'; for (const one of page.sheets()) if (near(rect(one.name), x, y, 4) || near(rect(one.body), x, y, 4)) return 'letters'; return 'wall';
  }
  const write = text => { if (cap.textContent === text) return; cap.textContent = text; cap.classList.remove('new'); void cap.offsetWidth; cap.classList.add('new'); };
  function look(what, quiet) { if (what === at && !quiet) return; if (at !== what) sure = null; at = what; for (const c of [...document.body.classList]) if (c.startsWith('at-')) document.body.classList.remove(c); if (what) document.body.classList.add('at-' + what); for (const [id, one] of drawn) one.el.classList.toggle('on', id === what); write(what ? (parts[what] ?? signs[what]).says() : say('Touch anything')); }
  let sure = null;
  async function press(what, x, y) {
    if (!what) return; const one = parts[what] ?? signs[what]; if (one.sure && sure !== what) { look(what); sure = what; write(one.sure()); return; } sure = null;
    const k = hub.scale, r = wall.getBoundingClientRect(); if (parts[what]) { if (what === 'wall') { move.v.b = .5; move.go({ b: 0 }, { stiff: 260, loose: .42 }); } } else { const e = drawn.get(what).el; e.animate({ scale: ['1', '.78', '1.12', '1'] }, { duration: 420, easing: 'ease-out' }); }
    await one.does([(x - r.left) / k, (y - r.top) / k]); if (!document.body.classList.contains('far')) return; for (const id of drawn.keys()) redraw(id); look(what, true); follow(650); if (what === 'cursor') page.sheet?.()?.stir();
  }
  // ---- the drawings
  const drawn = new Map(); function redraw(id) { const one = drawn.get(id), is = signs[id].draw?.() ?? id; if (one.is === is) return; one.is = is; const me = is === 'me', g = one.g; g.replaceChildren(...DRAWN[is].map(d => svg('path', { d, pathLength: 1 }))); g.setAttribute('transform', me ? 'translate(2 17) scale(.32)' : ''); g.style.strokeWidth = me ? 15.6 : 5; tween(620, k => { for (const p of g.children) p.setAttribute('stroke-dasharray', k >= 1 ? 'none' : `${k} 2`); }, { wait: one.wait }); one.wait = 0; }
  Object.keys(signs).forEach((id, i) => { const b = document.createElement('button'), s = svg('svg', { viewBox: '0 0 64 64' }), g = svg('g', { stroke: COLORS[i % COLORS.length][2] }, s); b.append(s); b.dataset.part = id; b.setAttribute('aria-label', signs[id].says()); row.append(b); drawn.set(id, { el: b, g, wait: 160 + i * 70 }); redraw(id); b.onpointerenter = () => look(id); });
  const state = () => row.classList.toggle('open', signs.chain?.open?.()); state();
  const hover = e => { const b = e.target.closest?.('[data-part]'); if (b) return look(b.dataset.part); const what = under(e.clientX, e.clientY); box.style.cursor = what ? 'pointer' : ''; if (what || e.pointerType !== 'touch') look(what); };
  const click = async e => { if (e.target.closest?.('.word')) return; const b = e.target.closest?.('[data-part]'), what = b?.dataset.part ?? under(e.clientX, e.clientY); if (!what) return page.close(); await press(what, e.clientX, e.clientY); state(); };
  const all = () => [...Object.keys(parts), ...drawn.keys()].filter(id => !['cursor', 'grey'].includes(id) || page.sheet?.() && page.writing());
  const keys = async e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const step = { ArrowRight: 1, ArrowDown: 1, Tab: e.shiftKey ? -1 : 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], list = all(); if (step) { e.preventDefault(); look(list[(list.indexOf(at) + step + list.length) % list.length] ?? list[0]); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const r = wall.getBoundingClientRect(); await press(at, r.left + r.width / 2, r.top + r.height / 2); state(); } };
  box.addEventListener('pointermove', hover); box.addEventListener('click', click); addEventListener('keydown', keys); look(null, true);
  end(() => { removeEventListener('resize', stand); removeEventListener('keydown', keys); box.removeEventListener('pointermove', hover); box.removeEventListener('click', click); box.style.cursor = ''; posing?.(); grey.remove(); for (const c of [...document.body.classList]) if (c === 'far' || c.startsWith('at-')) document.body.classList.remove(c); move.go({ x: 0, y: 0, s: 1, r: 0, b: 0 }, { stiff: 260, loose: .95, then: () => { hub.scale = 1; page.back(); } }); });
}
