// The phone has no Ctrl, so there is one squiggle under your thumb. Press it and everything you can do comes out of it: slide to one and let go, or just tap.
import { Body, clamp, tween } from './spring.js';
import { COLORS } from './note.js';
import { LOGO, svg } from './squiggle.js';
import { DRAWN } from './far.js';
import { say } from './say.js';

const SIGNS = { ...DRAWN, note: ['M32 12V52', 'M12 32H52'], find: ['M28 10A18 18 0 1 1 27.900 10', 'M41 41L54 54'], draw: ['M10 50C16 20 30 14 30 30C30 44 20 48 24 38C30 22 48 20 44 34C42 44 48 46 55 38'], color: ['M32 8Q50 28 50 38A18 18 0 0 1 14 38Q14 28 32 8Z'], share: ['M32 42V10', 'M20 21L32 9L44 21', 'M12 36V48Q12 54 18 54H46Q52 54 52 48V36'], undo: ['M22 12L10 24L22 36', 'M11 24H38A15 15 0 0 1 38 54H22'], gone: ['M12 18H52', 'M24 17V13Q24 9 28 9H36Q40 9 40 13V17', 'M17 19L20 50Q20.500 55 26 55H38Q43.500 55 44 50L47 19'], settings: ['M10 20H34', 'M46 20H54', 'M40 14A6 6 0 1 1 39.900 14', 'M10 44H18', 'M30 44H54', 'M24 38A6 6 0 1 1 23.900 38'], done: ['M12 34L26 48L52 16'] };
const draw = (id, color, wait = 0) => { const s = svg('svg', { viewBox: '0 0 64 64' }); const all = SIGNS[id].map(d => svg('path', { d, pathLength: 1, stroke: color }, s)); tween(420, k => { for (const p of all) p.setAttribute('stroke-dasharray', k >= 1 ? 'none' : `${k} 2`); }, { wait }); return s; };

/** `things` are the words from the thumb upwards, `ways` the signs beside it. Both answer with [id, says, does], fresh every time. */
export function hand({ things, ways, buzz, done }) {
  const el = document.createElement('button'), menu = document.createElement('div'); el.id = 'hand'; menu.id = 'menu'; menu.hidden = true; el.setAttribute('aria-label', say('What you can do')); document.body.append(menu, el);
  const mark = svg('svg', { viewBox: '0 0 188 98' }, el), line = svg('path', { d: LOGO, pathLength: 1 }, mark), tick = svg('svg', { viewBox: '0 0 64 64', class: 'tick' }, el); svg('path', { d: SIGNS.done[0] }, tick);
  let open = false, rows = [], at = null, from = null; const size = new Body({ s: 1 }, ({ s }) => { el.style.transform = `scale(${s})`; });
  const look = row => { if (row === at) return; at?.el.classList.remove('on'); at = row; if (at) { at.el.classList.add('on'); buzz(); } };
  const over = (x, y) => { for (const r of rows) { const b = r.el.getBoundingClientRect(); if (y > b.top && y < b.bottom && x > b.left - (r.word ? 60 : 0) && x < b.right + 30) return r; } return null; };
  function show() {
    open = true; document.activeElement?.blur?.(); document.body.classList.add('handy'); menu.hidden = false; const words = things(), signs = ways(); rows = [];
    const list = document.createElement('div'), row = document.createElement('div'); list.className = 'words'; row.className = 'ways';
    words.forEach(([id, says, does], i) => { const b = document.createElement('button'), t = document.createElement('span'); t.textContent = says; const color = COLORS[i % COLORS.length][2]; b.dataset.id = id; b.append(t, draw(id, color, 60 + i * 26)); b.style.setProperty('--i', i); list.prepend(b); rows.push({ el: b, does, word: true }); });
    signs.forEach(([id, says, does, on], i) => { const b = document.createElement('button'); b.dataset.id = id; b.setAttribute('aria-label', says); b.append(draw(id, on ? '#fff' : '#ffffff80', 40 + i * 30)); b.style.setProperty('--i', signs.length - i); row.append(b); rows.push({ el: b, does }); });
    menu.replaceChildren(list, row); size.go({ s: 1.12 }, { stiff: 500, loose: .5 });
  }
  function shut() { if (!open) return; open = false; look(null); document.body.classList.remove('handy'); size.go({ s: 1 }, { stiff: 420, loose: .6 }); const old = menu.animate({ opacity: [1, 0], transform: ['none', 'translateY(14px)'] }, { duration: 150, fill: 'forwards' }); old.finished.then(() => { if (!open) menu.hidden = true; old.cancel(); }, () => {}); }
  const take = r => { shut(); r.does(); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); if (document.body.classList.contains('drawing')) { from = null; return; } from = { x: e.clientX, y: e.clientY, was: open }; el.setPointerCapture?.(e.pointerId); buzz(); if (!open) show(); });
  el.addEventListener('pointermove', e => { if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 14) { from.far = true; look(over(e.clientX, e.clientY)); } });
  const up = e => { const f = from; from = null; if (!f) { if (e.type === 'pointerup' && document.body.classList.contains('drawing')) done(); return; } if (e.type === 'pointerup' && f.far && at) return take(at); if (f.far || f.was || e.type !== 'pointerup') shut(); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  menu.addEventListener('click', e => { const r = rows.find(r => r.el.contains(e.target)); r ? take(r) : shut(); });
  return { shut, get open() { return open; }, wave() { tween(1100, k => line.setAttribute('stroke-dasharray', k >= 1 ? 'none' : `${k} 2`)); } };
}

/** Pull the page to the right and your notes are behind it. The page follows the finger. */
export function pull({ desk, may, show, wide = 104 }) {
  let from = null, out = false; const at = new Body({ x: 0 }, ({ x }) => { desk.style.translate = x ? `${x}px 0` : ''; });
  const go = on => { out = on; show(on); at.go({ x: on ? wide : 0 }, on ? { stiff: 260, loose: .78 } : { stiff: 210, loose: .86, wait: 110 }); };
  desk.addEventListener('pointerdown', e => { from = e.isPrimary && may() ? { x: e.clientX, y: e.clientY, was: out, t: performance.now() } : null; });
  addEventListener('pointermove', e => { if (!from) return; const dx = e.clientX - from.x, dy = e.clientY - from.y; if (!from.on) { if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { from = null; return; } if (Math.abs(dx) < 12 || from.was === dx > 0) return; from.on = true; document.activeElement?.blur?.(); show(true); } const x = (from.was ? wide : 0) + dx; at.go({ x: x < 0 ? x * .12 : x > wide ? wide + (x - wide) * .22 : x }, { stiff: 1600, loose: .95 }); });
  const end = e => { const f = from; from = null; if (!f) return; if (!f.on) { if (out && e.type === 'pointerup') go(false); return; } const v = (e.clientX - f.x) / Math.max(1, performance.now() - f.t); go(clamp(at.at.x / wide) + v * .8 > .5); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  return { get out() { return out; }, shut: () => out && go(false) };
}
