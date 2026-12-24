// One app, three ways to see the same notes: Pages, Pile, Days. Every note is always the same piece of paper, it only moves.
import { clamp } from './spring.js';
import { Sheet } from './sheet.js';

/** On a phone you read first. The keyboard only comes when you touch the words. */
const touch = matchMedia('(hover: none)').matches, safe = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top')) || 0;
const fit = name => { const n = name.length; return n <= 13 ? 1 : Math.max(.46, (13 / n) ** .75); }, rnd = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
export function table({ desk, world, hub }) {
  const sheets = new Map(), S = { mode: null, now: null, notes: [], sheets, go, open, layout, focus, wrote, drop, visible, sheet: note => sheets.get(note), begin, order, reveal, home };
  let W = innerWidth, H = innerHeight, plan = new Map(), top = 0;
  /** The newest day first. */
  function order() { return [...S.notes].sort((a, b) => b.look.made - a.look.made); }
  const room = w => Math.max(W - w - 36, W < 700 ? 60 : 150);
  const form = {
    pages(note) { const u = clamp(W / 1200, .62, 1.15), bs = 34 * u, m = clamp(W * .141, 26, 170), cw = Math.min(W - 2 * m, bs * 26.5); return { x: 0, y: 0, w: W, h: H, r: 0, rad: 0, px: Math.max(m, (W - cw) / 2), py: Math.max(76, 112 * u) + safe, ts: 108 * u * fit(note.title), gap: 24 * u, bs, cw, k: 0, o: 1, s: 1 }; },
    /** On a phone every paper sticks out from under the next one, so you can read what it is called. */
    pile(note, i) {
      const v = clamp(W / 1200, .64, 1.12), slim = W < 700, w = Math.min(560 * v, slim ? W * .8 : W - 36), h = 400 * v, cols = slim ? 1 : Math.max(1, Math.round(W / (w * .72))), at = note.look.at ?? (slim ? [(i % 2 ? .9 : .1) + (rnd(i + 3) - .5) * .3, 26 + i * 176 + rnd(i * 2.3 + 1) * 24, (rnd(i * 5.1) - .5) * 9] : [cols < 2 ? .5 : (i % cols) / (cols - 1) + (rnd(i + 3) - .5) * .1, 26 + Math.floor(i / cols) * 300 + rnd(i * 2.3 + 1) * 60, (rnd(i * 5.1) - .5) * 14]), on = note === S.now && S.held;
      return { x: (W - w) / 2 + (clamp(at[0], -.25, 1.25) - .5) * room(w), y: Math.max(8, at[1] * v) + safe, w, h, r: on ? 0 : at[2], rad: 34 * v, px: 44 * v, py: 42 * v, ts: 66 * v * fit(note.title), gap: 14 * v, bs: 26 * v, cw: w - 88 * v, k: 1, o: 1, s: 1 };
    },
    days(note) { const g = form.pages(note), u = g.bs / 34; return { ...g, h: 420 * u, py: 134 * u + safe * .4, ts: 112 * u * fit(note.title), k: 1 }; },
  };
  /** How tall it has to be for everything in it. Nobody measures what nobody sees. */
  function tall(note, g, mode) {
    const id = `${mode} ${W} ${note.version} ${document.documentElement.className}`; if (note.tall?.id === id) return note.tall.h; const sheet = sheets.get(note), foot = mode === 'pages' ? H * .4 : g.py * .8;
    if (!sheet) { const wide = g.cw / (g.bs * .47), lines = note.text.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / wide)), 0); return g.py + g.ts + g.gap + lines * g.bs * 1.5 + foot; }
    const was = { ...sheet.move.at }; sheet.apply(g); const real = sheet.move.at; sheet.move.at = g; const h = g.py + sheet.tall + foot; sheet.move.at = real; sheet.apply(was); note.tall = { id, h }; return h;
  }
  /** Where everything belongs, for the way you look at it now. */
  function lay() {
    plan = new Map(); let y = 0, far = H; const all = order();
    if (S.mode === 'pages') { if (S.now) { const g = form.pages(S.now); g.h = Math.max(H, tall(S.now, g, 'pages')); plan.set(S.now, g); far = g.h; } }
    else all.forEach((note, i) => { const g = form[S.mode](note, i); if (S.mode === 'days') { g.h = Math.max(g.h, tall(note, g, 'days')); g.y = y; y += g.h; } else if (note === S.now && S.held) g.h = Math.max(g.h, tall(note, g, 'pile')); plan.set(note, g); far = Math.max(far, g.y + g.h + (S.mode === 'pile' ? 60 : 0)); });
    if (S.mode === 'days') far = Math.max(far, H); world.style.height = far + 'px';
  }
  function visible() { return [...plan].filter(([, g]) => g.y + g.h > desk.scrollTop - 260 && g.y < desk.scrollTop + H + 260).map(p => p[0]); }
  function sheet(note) { let s = sheets.get(note); if (!s) { s = new Sheet(note, hub); sheets.set(note, s); world.append(s.el); } return s; }
  function away(note) { const s = sheets.get(note); if (!s) return; sheets.delete(note); s.end(); }
  const height = (note, i) => S.mode === 'pile' ? 10 + (note === S.now && S.held ? 9e5 : i + (note.touched ?? 0) * 1000) : note === S.now ? 2 : 1;
  function stack() { order().forEach((note, i) => { const s = sheets.get(note); if (s) { s.el.style.zIndex = height(note, i); s.el.classList.toggle('on', note === S.now && (S.mode === 'pages' || !!S.held)); } }); }
  /** Puts everything in its place, at once. */
  function layout({ soft = false } = {}) {
    if (!S.mode) return; W = desk.clientWidth; H = desk.clientHeight; lay(); let show = visible(); for (const note of show) sheet(note); if (S.mode === 'days') { lay(); show = visible(); }
    for (const [note, s] of sheets) { const g = plan.get(note); if (!show.includes(note) && note !== S.now) { if (!s.leaving) away(note); } else if (g && !s.held) { if (soft) s.move.go(g, { stiff: 260, loose: .8 }); else if (!s.move.stop) s.move.put(g); else s.move.go(g); } } stack();
  }
  function reveal(note, mode = S.mode) { const g = plan.get(note); if (!g) return 0; const max = Math.max(0, parseFloat(world.style.height) - H); return clamp(mode === 'pages' ? note.scroll ?? 0 : mode === 'days' ? g.y - 96 : g.y + g.h > desk.scrollTop + H || g.y < desk.scrollTop ? g.y - (H - g.h) / 2 : desk.scrollTop, 0, max); }
  /** To another way of looking, or to another note. The paper itself flies there. */
  function go(mode, note = S.now) {
    const from = S.mode, old = S.now; if (from === mode && old === note && sheets.has(note)) return; if (from === 'pages' && old) old.scroll = desk.scrollTop; const list = order(), was = desk.scrollTop, mid = list.indexOf(note);
    S.mode = mode; S.now = note; S.held = mode === 'pages' || S.held && old === note; W = desk.clientWidth || W; H = desk.clientHeight || H; for (const m of ['pages', 'pile', 'days']) document.body.classList.toggle(m, m === mode);
    lay(); const before = new Set(sheets.keys()), near = visible(); if (note) sheet(note); lay(); let to = note ? reveal(note, mode) : 0; const show = new Set([...near, ...visible()]); world.style.height = Math.max(parseFloat(world.style.height), to + H) + 'px'; desk.scrollTop = to; to = desk.scrollTop; for (const n of visible()) show.add(n); if (note) show.add(note); for (const n of show) sheet(n); if (mode === 'days') { lay(); to = desk.scrollTop = reveal(note, mode); for (const n of visible()) { show.add(n); sheet(n); } }
    for (const n of before) { const s = sheets.get(n); s.leaving = false; s.move.put({ y: s.move.at.y + to - was }); }
    for (const n of show) {
      const s = sheets.get(n), g = plan.get(n), i = list.indexOf(n), side = i - mid; if (!g) continue;
      if (!before.has(n)) { const dir = i % 2 ? 1 : -1; s.move.put(!from ? { ...g, o: 0, y: g.y + (mode === 'pages' ? 26 : 90) } : mode === 'pile' ? { ...g, x: dir < 0 ? -g.w - 160 : W + 160, y: g.y + dir * 220 * (i % 3 - 1), r: dir * 40 } : mode === 'days' ? { ...g, y: g.y + (side < 0 ? -H : H) } : { ...g, y: g.y + (list.indexOf(old) < i ? 54 : -54), o: 0 }); }
      s.move.go({ ...g }, { wait: mode === 'pages' ? from === 'pages' && !before.has(n) ? 90 : 0 : Math.min(8, Math.abs(side)) * 34, stiff: from === mode ? 420 : mode === 'pages' ? 210 : 170, loose: from === mode || mode === 'pages' ? .95 : .74 });
    }
    for (const n of before) if (!show.has(n)) { const s = sheets.get(n), side = list.indexOf(n) - mid, i = list.indexOf(n); s.leaving = true; if (s.el.contains(document.activeElement)) document.activeElement.blur(); s.move.go(i < 0 ? { o: 0 } : from === 'days' && mode === 'pages' ? { y: s.move.at.y + Math.sign(side) * H * 1.1 } : { o: 0, ...(from === 'pages' && { y: s.move.at.y + (side < 0 ? -40 : 40) }) }, { stiff: from === 'pages' && mode === 'pages' ? 1500 : 420, loose: 1, then: () => { if (s.leaving) away(n); } }); }
    stack(); hub.moved(from !== mode);
  }
  /** Reading and writing in one of them. */
  function open(note, mode = S.mode) { go(mode, note); if (note) focus(note, touch && !note.empty ? null : undefined); }
  function focus(note, spot) { S.now = note; const pile = S.mode === 'pile'; if (pile && !S.held) { note.touched = ++top; } S.held = true; stack(); if (S.mode !== 'pages') layout({ soft: true }); const s = sheets.get(note); if (!s) return; if (spot !== null) s.go(spot ?? note.spot ?? (note.empty ? { part: 0, a: 0, b: 0 } : undefined)); hub.moved(); }
  /** Lets go of a paper in the pile. */
  function drop() { if (S.mode === 'pages' || !S.held) return; S.held = false; document.activeElement?.blur?.(); stack(); layout({ soft: true }); }
  function wrote(s) { s.note.version++; const g = plan.get(s.note), was = g?.h; lay(); const n = plan.get(s.note); if (n && was !== n.h || S.mode === 'pages') layout(); }
  function begin(notes) { S.notes = notes; }
  /** On the pile you find the ones you moved where you left them. */
  function home(note, at) { const v = clamp(W / 1200, .64, 1.12), g = form.pile(note, 0); note.look.at = [Math.round(clamp((at.x - (W - g.w) / 2) / room(g.w) + .5, -.25, 1.25) * 1000) / 1000, Math.round((at.y - safe) / v), Math.round(at.r * 10) / 10]; }
  let tick; desk.addEventListener('scroll', () => { tick ??= requestAnimationFrame(() => { tick = null; if (S.mode === 'pages' || !S.mode) return; for (const note of visible()) if (!sheets.has(note)) { const anchor = visible()[0], y = plan.get(anchor)?.y; const s = sheet(note); s.move.put(plan.get(note)); if (S.mode === 'days') { lay(); const by = (plan.get(anchor)?.y ?? y) - y; if (by) desk.scrollTop += by; } } layout(); }); }, { passive: true });
  addEventListener('resize', () => layout());
  return S;
}
