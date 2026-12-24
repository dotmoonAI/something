import { clamp, each, pause, still, tween } from './spring.js';
import { COLORS, Note } from './note.js';
import { table } from './desk.js';
import { LOGO, sign, svg } from './squiggle.js';
import { WALLS, dress } from './wall.js';
import { say, sentence, speak } from './say.js';
import { thinker } from './think.js';
import { gifs } from './gifs.js';
import { far } from './far.js';
import { hand, pull } from './hand.js';
import { brands } from './brands.js';
import { bringer } from './bring.js';

const { invoke } = window.__TAURI__.core, { listen } = window.__TAURI__.event, $ = id => document.getElementById(id), root = document.documentElement, make = (kind, name, text) => { const e = document.createElement(kind); if (name) e.className = name; if (text != null) e.textContent = text; return e; };
const deskEl = $('desk'), over = $('over'), does = $('does'), toastEl = $('toast'), touch = matchMedia('(hover: none)').matches; document.body.classList.toggle('touch', touch);
let start, settings = {}, layer = null;
const set = (name, value) => { settings[name] = value; invoke('set', { name, value }); };

// ---- telling
let quiet; export function tell(text, action, does) { clearTimeout(quiet); toastEl.replaceChildren(say(text)); if (action) { const b = make('button', '', say(action)); b.onclick = () => { toastEl.classList.remove('on'); does(); }; toastEl.append(b); } toastEl.classList.add('on'); quiet = setTimeout(() => toastEl.classList.remove('on'), action ? 7000 : 2800); }
const oops = e => tell(String(e?.message ?? e) || 'That didn’t work.');

// ---- keeping: every note is written down half a second after you stop
const hub = {
  drawing: false, posing: false, scale: 1,
  cursor() { const c = settings.cursor ?? 'fit'; return c === 'fit' ? { pages: 'line', pile: 'marker', days: 'dot' }[D.mode] ?? 'line' : c; },
  wrote(sheet, e) { D.wrote(sheet); later(sheet.note); see(); side(); T.wrote(sheet, e); },
  tab: sheet => T.take(sheet),
  moved(changed) { if (T.last !== D.now) { T.drop(); T.went(T.last); T.last = D.now; } side(); wear(); if (changed) does.classList.remove('on'); },
  /** What it looked like before this, so that Ctrl Z knows. A word is one step. */
  remember(note, kind) { const now = Date.now(), last = note.last; note.last = { kind, now }; if (kind && last?.kind === kind && now - last.now < 900) return; (note.past ??= []).push(shot(note)); if (note.past.length > 300) note.past.shift(); note.future = []; },
  async bring(files, { sheet, x, y, wall } = {}) { for (const file of files) try { const src = await keep(file), note = sheet?.note ?? D.now; if (wall || !sheet) paper(src, x == null ? undefined : [x, y]); else if (x != null) stick(sheet, src, file.name, x, y); else put(sheet, src, file.name); } catch (e) { oops(e); } },
};
const D = table({ desk: deskEl, world: $('world'), hub });
const T = thinker({ invoke, D, settings: () => settings, learnt: me => { start.me = me; }, tell }); document.body.append(T.about); T.about.onclick = () => { const n = T.about.note; T.hide(); visit(n); };
const shot = note => ({ title: note.title, text: note.text, look: JSON.stringify(note.look), spot: D.sheet(note)?.spot() });
const saving = new Map();
function later(note) { clearTimeout(note.timer); note.dirty = true; note.timer = setTimeout(() => store(note), 500); }
function store(note) {
  clearTimeout(note.timer); const go = (saving.get(note) ?? Promise.resolve()).then(async () => {
    if (!note.dirty || note.thrown || note.empty && !note.file) return; note.dirty = false; const raw = note.raw, { file, theirs } = await invoke('save', { file: note.file, name: note.name, text: raw });
    if (theirs != null) { const other = new Note({ file: note.file, text: theirs }), old = note.base ?? ''; hub.remember(note, ''); // Both of you wrote. Nothing of either is lost.
      if (other.text.startsWith(old) && old) note.text += other.text.slice(old.length); else if (other.text !== note.text) { note.text += `\n\n${other.text}`; tell('Somebody else wrote here too. Theirs is at the end.'); } note.base = other.text; D.sheet(note)?.show(); D.layout(); note.dirty = true; setTimeout(() => store(note)); }
    else { note.file = file; note.base = note.text; }
  }).catch(e => { note.dirty = true; oops(e); }); saving.set(note, go); return go;
}
export const settle = () => Promise.all(D.notes.filter(n => n.dirty).map(store));
async function keep(file) { const kind = (file.name?.match(/\.(\w{2,4})$/)?.[1] ?? file.type.split('/')[1] ?? '').replace('quicktime', 'mov'), bytes = new Uint8Array(await file.arrayBuffer()); return invoke('keep', bytes, { headers: { kind } }); }

function turn(note, from, to) { const s = note[from]?.pop(); if (!s) return; (note[to] ??= []).push(shot(note)); note.last = null; Object.assign(note, { title: s.title, text: s.text, look: JSON.parse(s.look) }); const sheet = D.sheet(note); note.version++; sheet?.show(); D.layout(); if (s.spot && sheet) sheet.go(s.spot); later(note); side(); wear(); }

// ---- notes
let back = null; const reading = mode => touch && mode === 'pile' ? (back = 'pile', 'pages') : mode;
function fresh() { const mode = reading(D.mode ?? settings.open ?? 'pages'); if (touch) setTimeout(() => invoke('keyboard').catch(() => {}), 60); if (D.now?.empty && !D.now.file) return D.open(D.now, mode); const used = D.notes.length ? D.order()[0].look.color ?? 0 : -1, note = new Note(); note.look.color = (used + 1) % COLORS.length; D.notes.push(note); D.open(note, mode); }
/** A note you left empty was never one. */
function sweep(but) { for (const note of [...D.notes]) if (note !== but && note.empty) { D.notes.splice(D.notes.indexOf(note), 1); if (note.file) { note.thrown = true; invoke('throw', { file: note.file }).catch(() => {}); } } }
function visit(note, mode = reading(D.mode)) { sweep(note); if (mode && mode !== D.mode || note !== D.now) D.open(note, mode ?? D.mode); else D.focus(note, touch ? null : undefined); if (D.mode === 'days') deskEl.scrollTo({ top: D.reveal(note), behavior: still.matches ? 'auto' : 'smooth' }); }
function way(mode) { back = null; if (mode === D.mode) return; let note = D.now; if (D.mode === 'days' && !D.held) { const mid = deskEl.scrollTop + innerHeight / 2; note = D.visible().find(n => { const s = D.sheet(n)?.move.at; return s && s.y <= mid && s.y + s.h > mid; }) ?? note; } if (note) note.spot = D.sheet(note)?.spot() ?? note.spot; if (mode === 'pages') D.open(note, mode); else { D.go(mode, note); if (D.held === false) document.activeElement?.blur?.(); } }
async function bin(note = D.now) { if (!note) return; await store(note); const list = D.order(), i = list.indexOf(note), next = list[i + 1] ?? list[i - 1]; note.thrown = true; D.notes.splice(D.notes.indexOf(note), 1); if (note.file) await invoke('throw', { file: note.file }).catch(oops); if (note === D.now) { D.held = false; if (D.mode === 'pages') next ? D.open(next) : fresh(); else { D.now = next ?? null; D.layout({ soft: true }); } } else D.layout({ soft: true }); D.sheets.get(note)?.end(); D.sheets.delete(note); side(); tell('Thrown away.', 'Bring it back', () => { note.thrown = false; note.file = null; note.dirty = true; D.notes.push(note); store(note); D.open(note); side(); }); }
function recolor() { const note = D.now; if (!note) return; hub.remember(note, ''); note.look.color = ((note.look.color ?? 0) + 1) % COLORS.length; D.sheet(note)?.dress(); later(note); side(); }
function see() { const now = D.now; if (now) now.time = Date.now(); }

// ---- pictures: in the line, anywhere on the page, or as what the page wears
import { media } from './sheet.js';
function put(sheet, src, name = '') { const e = media(src, name); e.className = 'gif pop'; e.contentEditable = 'false'; sheet.insert(e); e.addEventListener(e.nodeName === 'IMG' ? 'load' : 'loadeddata', () => { e.classList.remove('pop'); D.layout(); }, { once: true }); }
function stick(sheet, src, name, x, y) { const { note } = sheet, box = sheet.in.getBoundingClientRect(), em = sheet.move.at.bs; hub.remember(note, ''); const one = { src, name, x: Math.round((x - box.left) / box.width * 1000) / 1000, y: Math.round((y - box.top) / em * 100) / 100, w: 5.4, r: Math.round((Math.random() - .5) * 14) }; (note.look.stuck ??= []).push(one); sheet.dress(); sheet.stuck.get(one).animate({ scale: ['.4', '1'], opacity: [0, 1] }, { duration: 480, easing: 'cubic-bezier(.2, 1.5, .4, 1)' }); D.wrote(sheet); later(note); return one; }
function paper(src, from) { const note = D.now; if (D.mode !== 'pages' || !note) set('wall', src); else { hub.remember(note, ''); note.look.wall = src; later(note); } wear(from); }
const wearing = dress($('wall')); let lastWall; function wear(from) { const wall = (D.mode === 'pages' ? D.now?.look.wall : null) ?? settings.wall ?? ''; if (wall !== lastWall) { lastWall = wall; wearing(wall, from); } }
const files = e => [...e.dataTransfer?.items ?? []].some(i => i.kind === 'file');
addEventListener('dragover', e => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = files(e) ? 'copy' : 'none'; });
addEventListener('drop', e => { e.preventDefault(); if (layer) return; const got = [...e.dataTransfer.files].filter(f => /^(image|video)\//.test(f.type)); if (!got.length) { if (e.dataTransfer.files.length) tell('I can’t keep that kind of file.'); return; } const at = e.target.closest?.('.sheet')?.sheet ?? D.sheet(D.now); if (at && D.now !== at.note) D.focus(at.note, null); hub.bring(got, { sheet: at, x: e.clientX, y: e.clientY, wall: e.ctrlKey }); });

// ---- the hand: papers, pictures and the pen
let grab = null, picked = null; const pick = e => { picked?.classList.remove('sel'); picked = e; e?.classList.add('sel'); };
addEventListener('pointerdown', e => {
  if (e.button || layer) return; const sheet = e.target.closest?.('.sheet')?.sheet, box = sheet?.in.getBoundingClientRect(); pick(null);
  if (hub.drawing) { if (!sheet) return; e.preventDefault(); if (D.now !== sheet.note) { D.focus(sheet.note, null); } hub.remember(sheet.note, ''); const em = sheet.move.at.bs / 100; (sheet.note.look.ink ??= []).push(''); grab = { kind: 'pen', sheet, box, em, pts: [[(e.clientX - box.left) / em, (e.clientY - box.top) / em]] }; pen(e); return capture(e); }
  const pic = e.target.closest?.('.stuck, .gif');
  if (pic && (pic.sheet ?? sheet) && !(touch && D.mode === 'pile')) { if (D.mode === 'pile' && !sheet.on) return lift(e, sheet); e.preventDefault(); const r = pic.getBoundingClientRect(), corner = pic.one && e.clientX > r.right - r.width * .24 && e.clientY > r.bottom - r.height * .24; grab = { kind: corner ? 'size' : 'pic', sheet, pic, x: e.clientX, y: e.clientY, one: pic.one, from: pic.one && { ...pic.one } }; if (pic.one) { pick(pic); if (touch) tell('Move it, or pull its corner.', 'Take it off', () => picked && erase(picked)); } return capture(e); }
  if (touch) { if (sheet && D.mode === 'pile') soft(e, sheet); return; }
  if (sheet && D.mode === 'pile' && (!sheet.on || !e.target.closest('.name, .body'))) return lift(e, sheet); if (D.mode === 'pile' && !sheet) D.drop();
  if (sheet && !e.target.closest('.name, .body')) { if (D.now !== sheet.note || !sheet.on) { e.preventDefault(); D.focus(sheet.note); } else if (e.target === sheet.el || e.target === sheet.in) { e.preventDefault(); sheet.go(e.clientY < sheet.body.getBoundingClientRect().top ? { part: 0, a: 1e9, b: 1e9 } : undefined); } }
}, true);
const capture = e => { try { deskEl.setPointerCapture(e.pointerId); } catch { /* A made up one. */ } };
/** With a finger, up and down is for looking through the pile. Sideways, or after holding it for a moment, the paper comes along. */
function soft(e, sheet) { const at = sheet.move.at, g = grab = { kind: 'paper', sheet, x: e.clientX, y: e.clientY, from: { x: at.x, y: at.y, r: at.r }, vx: 0, vy: 0, last: performance.now(), lx: e.clientX, ly: e.clientY }; setTimeout(() => { if (grab !== g || g.far) return; g.up = true; invoke('buzz').catch(() => {}); sheet.el.style.zIndex = 9e4; sheet.move.go({ s: 1.05, r: at.r * .5 }, { stiff: 500, loose: .6 }); }, 230); }
if (touch) { addEventListener('touchmove', e => { if (grab && (grab.up || grab.far || grab.kind !== 'paper')) e.preventDefault(); }, { passive: false });
  // Beside the words, a tap goes to the end of them.
  addEventListener('click', e => { const s = e.target.closest?.('.sheet')?.sheet; if (layer || hub.drawing || !s || D.mode === 'pile' || e.target !== s.el && e.target !== s.in || side.out?.()) return; s.go(e.clientY < s.body.getBoundingClientRect().top ? { part: 0, a: 1e9, b: 1e9 } : undefined); invoke('keyboard').catch(() => {}); }); }
function lift(e, sheet) { if (!sheet.on) e.preventDefault(); const at = sheet.move.at; grab = { kind: 'paper', sheet, x: e.clientX, y: e.clientY, from: { x: at.x, y: at.y, r: at.r }, vx: 0, vy: 0, last: performance.now(), lx: e.clientX, ly: e.clientY }; capture(e); }
addEventListener('pointermove', e => {
  moving(); if (!grab) return; const { sheet } = grab, dx = e.clientX - grab.x, dy = e.clientY - grab.y; if (grab.kind === 'pen') return pen(e); if (!grab.far && Math.hypot(dx, dy) < 5) return;
  if (grab.kind === 'paper') {
    if (!grab.far) { grab.far = true; sheet.held = true; if (!sheet.on) { sheet.note.touched = (Math.max(0, ...D.notes.map(n => n.touched ?? 0)) + 1); sheet.el.style.zIndex = 9e4; } sheet.el.classList.add('held'); }
    const now = performance.now(), dt = Math.max(1, now - grab.last); grab.vx = grab.vx * .6 + (e.clientX - grab.lx) / dt * .4; grab.vy = grab.vy * .6 + (e.clientY - grab.ly) / dt * .4; Object.assign(grab, { last: now, lx: e.clientX, ly: e.clientY });
    sheet.move.go({ x: grab.from.x + dx, y: grab.from.y + dy, r: clamp(grab.from.r + grab.vx * 9, -24, 24), s: 1.035 }, { stiff: 1400, loose: .85 });
  } else if (grab.kind === 'pic') {
    if (!grab.far) { grab.far = true; hub.remember(sheet.note, ''); if (!grab.one) { const { pic } = grab, r = pic.getBoundingClientRect(), box = sheet.in.getBoundingClientRect(), em = sheet.move.at.bs; pic.remove(); sheet.input(); grab.one = { src: pic.dataset.src, name: pic.dataset.name, x: (r.left + r.width / 2 - box.left) / box.width, y: (r.top + r.height / 2 - box.top) / em, w: Math.max(4, r.width / em), r: Math.round((Math.random() - .5) * 12) }; grab.from = { ...grab.one }; (sheet.note.look.stuck ??= []).push(grab.one); sheet.dress(); pick(sheet.stuck.get(grab.one)); } }
    const box = sheet.in.getBoundingClientRect(); grab.one.x = Math.round((grab.from.x + dx / box.width) * 1000) / 1000; grab.one.y = Math.round((grab.from.y + dy / sheet.move.at.bs) * 100) / 100; sheet.place(grab.one);
  } else if (grab.kind === 'size') { if (!grab.far) { grab.far = true; hub.remember(sheet.note, ''); } grab.one.w = Math.round(clamp(grab.from.w + (dx + dy) / sheet.move.at.bs, 1.5, 40) * 100) / 100; sheet.place(grab.one); }
});
const letGo = e => {
  const g = grab; grab = null; if (!g) return; const { sheet } = g, { note } = sheet; sheet.held = false; sheet.el.classList.remove('held');
  if (g.kind === 'pen') { if (g.pts.length < 2) { g.pts.push([g.pts[0][0] + .1, g.pts[0][1]]); pen(e, g); } D.wrote(sheet); return later(note); }
  if (!g.far) { if (touch && g.kind === 'paper') { if (g.up) { sheet.move.go({ s: 1, r: g.from.r }, { stiff: 400, loose: .6 }); D.layout({ soft: true }); } else if (e.type === 'pointerup') { sweep(note); back = 'pile'; D.open(note, 'pages'); } } else if (g.kind === 'paper' && e.type === 'pointerup' && !sheet.on) { D.focus(note, null); aim(sheet, e); } else if (g.kind === 'pic' && !g.one) { const i = [...sheet.body.childNodes].indexOf(g.pic); if (i >= 0) { sheet.body.focus({ preventScroll: true }); getSelection().collapse(sheet.body, i + 1); sheet.look(); } } return; }
  if (g.kind === 'paper') { const idle = performance.now() - g.last > 90, vx = idle ? 0 : g.vx, vy = idle ? 0 : g.vy, at = sheet.move.to, x = at.x + vx * 130, y = Math.max(8, at.y + vy * 130), mid = x + at.w / 2; if (mid < -20 || mid > innerWidth + 20) { sheet.move.go({ x: mid < 0 ? -at.w * 1.5 : innerWidth + at.w * .5, r: vx * 40, s: 1 }, { stiff: 90, loose: 1 }); pause(260).then(() => bin(note)); return; }
    D.home(note, { x, y, r: sheet.on ? note.look.at?.[2] ?? 0 : clamp(g.from.r + vx * 5, -14, 14) }); later(note); D.layout({ soft: true }); }
  else { D.wrote(sheet); later(note); }
};
addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);
/** Writes on from where you pressed. */
function aim(sheet, e) { const p = document.caretPositionFromPoint?.(e.clientX, e.clientY), r = p ? { startContainer: p.offsetNode, startOffset: p.offset } : document.caretRangeFromPoint?.(e.clientX, e.clientY), part = r && [sheet.body, sheet.name].find(q => q.contains(r.startContainer)); if (!part) return sheet.go(); part.focus({ preventScroll: true }); getSelection().collapse(r.startContainer, r.startOffset); sheet.look(true); }
function pen(e, g = grab) { const { sheet, box, em, pts } = g; const p = [(e.clientX - box.left) / em, (e.clientY - box.top) / em], q = pts.at(-1); if (pts.length > 1 && Math.hypot(p[0] - q[0], p[1] - q[1]) < 5 && g === grab) return; pts.push(p); const f = n => Math.round(n); let d = `M${f(pts[0][0])} ${f(pts[0][1])}`; for (let i = 1; i < pts.length - 1; i++) d += `Q${f(pts[i][0])} ${f(pts[i][1])} ${f((pts[i][0] + pts[i + 1][0]) / 2)} ${f((pts[i][1] + pts[i + 1][1]) / 2)}`; d += `L${f(pts.at(-1)[0])} ${f(pts.at(-1)[1])}`; const ink = sheet.note.look.ink; ink[ink.length - 1] = d; sheet.dress(); }
function draw(on = !hub.drawing) { hub.drawing = on; document.body.classList.toggle('drawing', on); if (on) { document.activeElement?.blur?.(); tell(touch ? 'Draw with your finger.' : 'Draw. Esc when you’re done.'); } else { toastEl.classList.remove('on'); if (D.now) D.focus(D.now, touch ? null : undefined); } }

let marking; document.addEventListener('selectionchange', () => { const s = D.now && D.sheet(D.now); T.moved(s); if (!s?.part) return; clearTimeout(marking); marking = setTimeout(() => { if (s.part && !s.typing) s.mark(); }, 250); const r = s.look(); if (r && !grab) { const low = innerHeight - 90, up = 84; if (r.y > low) deskEl.scrollTop += r.y - low; else if (r.y < up && deskEl.scrollTop) deskEl.scrollTop -= up - r.y; } });
document.addEventListener('focusin', e => { const s = e.target.closest?.('.sheet')?.sheet; if (s && (D.now !== s.note || !D.held)) { if (D.now !== s.note) sweep(s.note); D.focus(s.note, null); } });
document.addEventListener('focusout', () => setTimeout(() => { for (const s of D.sheets.values()) if (!s.part) s.look(); }));
let idle; function moving() { document.body.classList.add('moving'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.remove('moving'), 1600); }

// ---- the side: there when you need it
const sideEl = $('side'), tip = make('div'); tip.id = 'tip'; document.body.append(tip); const signs = new Map(); let shown = 0, sideStop, sideOn = false;
/** Pointing at a sign says its name. What you had open steps back for it. */
function point(on) { tip.classList.toggle('on', on); deskEl.classList.toggle('behind', on); }
function side() {
  const kind = settings.side ?? 'squiggles', list = D.order(), key = `${kind}|${list.map(n => n.name.slice(0, 40) + (n.look.color ?? 0)).join('|')}`; sideEl.className = `${kind}${sideOn ? ' open' : ''}`;
  if (side.key !== key) { side.key = key; signs.clear(); sideEl.replaceChildren(...list.map(note => { const b = make('button'), color = note.color[2]; b.setAttribute('aria-label', note.name || say('New note')); if (kind === 'names') { const s = make('span', '', note.name || say('New note')); s.style.color = color; b.append(s); signs.set(note, { far: v => { s.style.opacity = v; s.style.transform = `translateX(${(v - 1) * 18}px)`; } }); } else if (kind === 'dots') { const i = make('i'); i.style.background = color; b.append(i); signs.set(note, { far: v => { i.style.transform = `scale(${v})`; } }); } else { const s = sign(note.name, color); b.append(s.el); signs.set(note, s); }
    b.onclick = () => { point(false); visit(note); }; b.onpointerenter = () => { if (kind === 'names' || note === D.now && D.mode === 'pages' || hub.posing) return; const r = b.getBoundingClientRect(); tip.textContent = note.name || say('New note'); tip.style.color = color; tip.style.top = r.top + r.height / 2 + 'px'; point(true); }; b.onpointerleave = () => point(false); b.note = note; return b; })); paintSide(); }
  for (const b of sideEl.children) b.classList.toggle('on', b.note === D.now);
}
function paintSide() { let i = 0; const n = Math.max(1, Math.min(12, signs.size)); for (const s of signs.values()) { const lag = Math.min(i++, 11) / n * .45; const k = clamp((shown - lag) / .55); s.far(k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2); } }
function showSide(on) { on = on || hub.posing || settings.when === 'always'; if (on === sideOn) return; sideOn = on; sideEl.classList.toggle('open', on); if (!on) point(false); else [...sideEl.children].find(b => b.note === D.now)?.scrollIntoView({ block: 'nearest' }); sideStop ??= each((_, step) => { shown = still.matches ? +sideOn : clamp(shown + (sideOn ? step / .75 : -step / (touch ? .2 : .4))); paintSide(); if (shown === +sideOn) { sideStop = null; return false; } }); }
let near = false; addEventListener('pointermove', e => { if (e.pointerType === 'touch' || grab || hub.posing) return; const wide = sideEl.offsetWidth, was = near; near = near ? e.clientX < wide + 24 : e.clientX < 16 && e.clientY > 44; if (near !== was) showSide(near || held); }); document.addEventListener('pointerleave', e => { if (e.pointerType === 'touch') return; near = false; if (!held) showSide(false); });

// ---- keys: hold Ctrl and everything you can do shows up
const caps = new Map(); const gifKey = () => start.gifs ? '{Ctrl} and {N} for a new note, {K} to find one, {G} for a gif, {D} to draw, {E} for another color, {B} to bring it to your phone.' : '{Ctrl} and {N} for a new note, {K} to find one, {D} to draw, {E} for another color, {B} to bring it to your phone.'; function help() { const cap = k => { const e = make('kbd', '', k); caps.set(k, e); return e; }; does.replaceChildren(sentence(gifKey(), cap), make('br'), sentence('{1} for pages, {2} for the pile, {3} for days, {,} for settings.', cap)); }
let held = false, holding; const release = () => { clearTimeout(holding); if (!held) return; held = false; does.classList.remove('on'); showSide(near); for (const e of caps.values()) e.classList.remove('hit'); };
const KEYS = { n: () => { sweep(); fresh(); }, k: () => find(), d: () => draw(), g: () => search(), e: recolor, ',': () => options(), b: () => mate.note(), s: () => { settle(); tell('It saves itself.'); }, 1: () => way('pages'), 2: () => way('pile'), 3: () => way('days'), z: () => D.now && turn(D.now, 'past', 'future'), y: () => D.now && turn(D.now, 'future', 'past'), Z: () => D.now && turn(D.now, 'future', 'past') };
addEventListener('keydown', e => {
  if (e.key === 'Control' && !e.repeat && !layer) { clearTimeout(holding); holding = setTimeout(() => { held = true; does.classList.add('on'); caps.get('Ctrl')?.classList.add('hit'); showSide(true); }, 380); return; }
  if (e.key === 'Escape') { if (layer) return shut(); if (hub.drawing) return draw(false); if (picked) return pick(null); if (D.mode === 'pile') return D.drop(); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && picked) { e.preventDefault(); return erase(picked); }
  if (!e.ctrlKey && !e.metaKey || e.altKey) return; clearTimeout(holding); if (layer && layer.id === 'door') return;
  if (e.shiftKey && ['Delete', 'Backspace'].includes(e.key)) { e.preventDefault(); release(); return bin(); }
  if (['ArrowUp', 'ArrowDown', 'Tab'].includes(e.key) && !e.shiftKey && !layer) { e.preventDefault(); const list = D.order(), i = list.indexOf(D.now) + (e.key === 'ArrowUp' ? -1 : 1); if (list[i]) visit(list[i]); return; }
  const go = KEYS[e.key] ?? KEYS[e.key.toLowerCase()]; if (!go) { if (['p', 'r', 'f', 'u', 'j', 'o', 'h'].includes(e.key.toLowerCase())) { e.preventDefault(); if (e.key.toLowerCase() === 'f') find(); } return; } if (layer && ['z', 'y', 'Z'].includes(e.key)) return; e.preventDefault(); const cap = caps.get(e.key.toUpperCase()); cap?.classList.add('hit'); setTimeout(() => { release(); cap?.classList.remove('hit'); }, held ? 170 : 0); if (e.key === ',' && layer?.id === 'settings') return shut(); if (layer) shut(true); go();
});
addEventListener('keyup', e => { if (e.key === 'Control') release(); }); addEventListener('blur', () => { release(); settle(); }); addEventListener('contextmenu', e => { if (!e.target.closest?.('.on .name, .on .body, input')) e.preventDefault(); });

// ---- pages on top: settings, finding, the door
function show(id, solid) { shut(true); release(); if (hub.drawing) draw(false); const spot = D.now && D.sheet(D.now)?.spot(); T.drop(); T.hide(); layer = { id, spot, end: [] }; over.replaceChildren(); over.className = solid ? 'solid' : ''; over.hidden = false; document.body.classList.add('layer'); over.scrollTop = 0; document.activeElement?.blur?.(); return over; }
function shut(quick) { if (!layer) return; const { spot, end } = layer; end.forEach(f => f()); layer = null; document.body.classList.remove('layer'); const old = over.cloneNode(true); over.hidden = true; if (!still.matches) { old.removeAttribute('id'); old.style.cssText = 'position:fixed;inset:0;z-index:50;pointer-events:none;overflow:hidden'; old.id = 'over'; document.body.append(old); old.animate({ opacity: [1, 0], transform: ['none', 'scale(.98)'] }, { duration: 200, fill: 'forwards' }).finished.then(() => old.remove()); } if (!quick && D.now && D.mode && (touch ? spot : D.mode === 'pages' || spot)) { D.focus(D.now, null); D.sheet(D.now)?.go(spot ?? undefined); } }
const enter = (e, i) => { e.classList.add('in'); e.style.setProperty('--i', i); return e; };
function word(text, press) { const b = make('button', 'word'), s = make('span', '', say(text)); b.append(s); b.say = t => { s.textContent = say(t); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 420); }; b.onclick = () => press(b); return b; }
const CHOICES = { letters: [['normal', 'Normal letters'], ['thin', 'Thin letters'], ['fat', 'Fat letters']], cursor: [['fit', 'Whatever fits'], ['line', 'A line'], ['marker', 'A marker'], ['dot', 'A dot']], side: [['squiggles', 'Squiggles'], ['names', 'Names'], ['dots', 'Dots']], open: [['pages', 'Pages'], ['pile', 'A pile'], ['days', 'Days']] };
const erase = one => { const { sheet } = one; hub.remember(sheet.note, ''); sheet.note.look.stuck.splice(sheet.note.look.stuck.indexOf(one.one), 1); pick(null); sheet.dress(); D.wrote(sheet); later(sheet.note); };
const wallName = () => WALLS.find(w => w[0] === (settings.wall ?? ''))?.[1] ?? 'something of mine';
function apply() { root.classList.toggle('thin', settings.letters === 'thin'); root.classList.toggle('fat', settings.letters === 'fat'); D.layout(); side(); showSide(near); wear(); }
function options() {
  const writing = () => D.mode === 'pages' && !!D.now, sheet = () => D.now && D.sheet(D.now), now = name => CHOICES[name][Math.max(0, CHOICES[name].findIndex(c => c[0] === settings[name]))], next = name => { const all = CHOICES[name]; set(name, all[(all.indexOf(now(name)) + 1) % all.length][0]); apply(); };
  // The cursor goes to the end of its line, where grey words would be.
  const was = sheet()?.spot(); if (writing()) { const t = D.now.text, a = was?.part ? t.indexOf('\n', was.a) : t.indexOf('\n'); sheet().go({ part: 1, a: a < 0 ? 1e9 : a, b: a < 0 ? 1e9 : a }); }
  hub.posing = true; const box = show('settings'); if (touch && writing()) { deskEl.classList.add('aside'); layer.end.push(() => deskEl.classList.remove('aside')); } if (was) layer.spot = was; showSide(true); const low = make('p', 'low'), more = make('span'); low.append(`Something ${start.version} · ${say('Built with Llama')}`, more);
  const wear1 = (value, from) => { set('wall', value); if (D.now?.look.wall && D.mode === 'pages') { delete D.now.look.wall; later(D.now); } wear(from); };
  far({ box, hub, low, end: f => layer.end.push(f, () => { hub.posing = false; showSide(false); }),
    page: { wall: $('wall'), desk: deskEl, side: sideEl, sheet, writing, sheets: () => [...D.sheets.values()], greyOn: () => settings.suggest !== 'nothing', close: () => shut(), back() { const s = D.now && D.sheet(D.now); if (s?.part) s.look(true); } },
    parts: {
      wall: { says: () => { const n = say(wallName()); return n[0].toUpperCase() + n.slice(1); }, does: from => { const i = WALLS.findIndex(w => w[0] === (settings.wall ?? '')); wear1(WALLS[(i + 1) % WALLS.length][0], from); } },
      letters: { says: () => say(now('letters')[1]), does: () => next('letters') }, cursor: { says: () => say(now('cursor')[1]), does: () => next('cursor') },
      grey: { says: () => say(settings.suggest === 'nothing' ? 'No suggestions' : 'Suggestions'), does: () => set('suggest', settings.suggest === 'nothing' ? 'words' : 'nothing') },
      side: { says: () => say(now('side')[1]) + (settings.when === 'always' ? ', ' + say('always') : ''), does: () => { const last = now('side')[0] === 'dots'; if (last) set('when', settings.when === 'always' ? 'need' : 'always'); next('side'); } },
    },
    signs: {
      open: { says: () => say(now('open')[1]), draw: () => now('open')[0], does: () => { next('open'); way(settings.open); document.activeElement?.blur?.(); } },
      photo: { says: () => say('A photo of yours'), does: from => { const f = make('input'); f.type = 'file'; f.accept = 'image/*,video/*'; f.onchange = async () => { try { if (f.files[0]) wear1(await keep(f.files[0])); } catch (e) { oops(e); } }; f.click(); } },
      me: { says: () => say('What I know'), does: () => me() },
      [window.PHONE ? 'computer' : 'phone']: { says: () => say(window.PHONE ? 'Notes to and from your computer' : 'Notes to and from your phone'), does: () => mate.page() },
      ...!window.PHONE && { chain: { says: () => say(settings.chain ? 'Open to Moonwalk and your AI' : 'Closed to other apps'), open: () => !!settings.chain, does: async () => { try { const on = !settings.chain, text = await invoke('chain', { on }); settings.chain = on; if (on) tell('Give this to your AI once.', 'Copy it', () => navigator.clipboard.writeText(text).then(() => tell('Copied.'), oops)); } catch (e) { oops(e); } } } },
      ...!window.PHONE && { folder: { says: () => say('Your files'), does: () => invoke('folder').catch(oops) } },
      dotmoon: { says: () => say('More from DotMoon'), does: () => invoke('browse', { link: 'https://dotmoon.vercel.app/discover' }).catch(oops) },
      you: { says: () => start.account ?? '', sure: () => say('Sign out?'), does: async () => { await settle(); await invoke('sign_out'); } },
    } });
  invoke('newest').then(v => { if (!v) return; more.replaceChildren(' · ', word('Get the new one', () => renew(far => more.replaceChildren(' · ', far)))); }, () => {});
}
/** Everything it knows about you, and pressing one makes it forget. */
function me() {
  const box = show('me'), logo = svg('svg', { viewBox: '0 0 188 98', class: 'melogo' }), line = svg('path', { d: LOGO, pathLength: 1 }, logo), all = make('div'), low = enter(make('p', 'low'), 8); all.id = 'facts'; box.append(logo, all, low); tween(900, k => line.setAttribute('stroke-dasharray', k >= 1 ? 'none' : `${k} 2`));
  const paint = first => { const list = start.me ?? []; if (!list.length) { all.replaceChildren(enter(make('p', '', say('I don’t know anything about you yet. Write a little.')), 1)); low.textContent = ''; return; } if (first) { all.replaceChildren(...list.map((fact, i) => { const b = enter(make('button', '', fact), Math.min(i, 12)); b.style.color = COLORS[i % COLORS.length][2]; b.onclick = async () => { try { start.me = await invoke('forget', { fact }); b.classList.add('gone'); await pause(420); const from = b.offsetHeight; b.style.overflow = 'hidden'; await b.animate({ height: [from + 'px', '0px'], opacity: [.3, 0] }, { duration: still.matches ? 1 : 240, easing: 'ease-out' }).finished; b.remove(); paint(); } catch (e) { oops(e); } }; return b; })); low.replaceChildren(say(window.PHONE ? 'Press one and I forget it. It never leaves this phone, except to finish a sentence.' : 'Press one and I forget it. It’s all in one file on this computer.'), ' ', word(settings.remember === 'nothing' ? 'Start remembering' : 'Stop remembering', b => { const off = settings.remember !== 'nothing'; set('remember', off ? 'nothing' : 'all'); b.say(off ? 'Start remembering' : 'Stop remembering'); }), ' ', word('Forget everything', async () => { start.me = await invoke('forget', {}); paint(); })); } }; paint(true);
}
/** A GIF: in the line, stuck anywhere, or as the wallpaper. */
function search() {
  if (!start.gifs) return tell('There are no GIFs in this version yet.'); const box = show('gif'); layer.back = true;
  gifs({ box, invoke, oops, end: f => layer.end.push(f), take(src, name, how, r) { shut(); const s = D.sheet(D.now); if (how === 'wall') paper(src, [r.left + r.width / 2, r.top + r.height / 2]); else if (s && how === 'stick') { const b = s.in.getBoundingClientRect(); stick(s, src, name, Math.min(b.right - 60, b.left + b.width * .8), clamp(s.body.getBoundingClientRect().bottom + s.move.at.bs * 3.4, 120, innerHeight - 120)); } else if (s) put(s, src, name); } });
}
const bare = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function find() {
  const box = show('find'), ask = make('input'), found = make('div'); ask.id = 'ask'; ask.placeholder = say('Find a note'); ask.spellcheck = false; found.id = 'found'; let list = [], at = 0;
  const paint = () => { [...found.children].forEach((b, i) => b.classList.toggle('on', i === at)); found.children[at]?.scrollIntoView({ block: 'nearest' }); }, take = n => { const words = ask.value; shut(true); visit(n); if (words.trim()) mark(n, words); };
  const look = () => { const words = bare(ask.value).split(/\s+/).filter(Boolean); list = D.order().filter(n => !n.empty).map(n => { const t = bare(n.name), b = bare(n.words); return { n, s: words.every(w => t.includes(w) || b.includes(w)) ? 1 + (words.length && t.startsWith(words[0]) ? 3 : 0) + (words.length && words.every(w => t.includes(w)) ? 2 : 0) : 0 }; }).filter(r => r.s).sort((a, b) => b.s - a.s).slice(0, 40).map(r => r.n); at = 0; found.replaceChildren(...list.map((n, i) => { const b = enter(make('button'), Math.min(i, 8)), text = n.words, hit = words.length ? bare(text).indexOf(words[0]) : 0; const t = make('b', '', n.name); t.style.color = n.color[2]; b.append(t, make('small', '', hit > 30 ? '…' + text.slice(text.indexOf(' ', hit - 28), hit + 120).trim() : text.slice(0, 130))); b.onclick = () => take(n); b.onpointermove = () => { if (at !== i) { at = i; paint(); } }; return b; })); if (!list.length) found.append(make('p', '', say('Nothing with that in it.'))); paint(); };
  ask.oninput = look; ask.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = clamp(at + (e.key === 'ArrowDown' ? 1 : -1), 0, list.length - 1); paint(); } else if (e.key === 'Enter' && list[at]) { e.preventDefault(); take(list[at]); } }; box.append(ask, found); look(); ask.focus();
}
/** Selects what you looked for. */
function mark(note, text) { const s = D.sheet(note), i = bare(note.text).indexOf(bare(text.trim())); if (s && i >= 0 && bare(note.text).length === note.text.length && !note.text.slice(0, i).includes('](')) s.go({ part: 1, a: i, b: i + text.trim().length }); }
function door() {
  const box = show('door', true), at = make('div'); at.id = 'door'; const logo = svg('svg', { viewBox: '0 0 188 98' }), line = svg('path', { d: LOGO, pathLength: 1 }, logo), p = enter(make('p'), 8), low = enter(make('p', 'low'), 10); at.append(logo, enter(make('h1', '', say('Notes that remember you.')), 6), p, low); box.append(at); low.textContent = say('It’s your DotMoon account, the same one everywhere.');
  tween(1500, k => { line.setAttribute('stroke-dasharray', k >= 1 ? 'none' : `${k} 2`); }, { ease: k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2 });
  const ask = () => p.replaceChildren(sentence('Come in with {google} or {github}.', k => word(k === 'google' ? 'Google' : 'GitHub', async () => { p.replaceChildren(sentence('Your browser is open. {stop}', () => word('Never mind', () => { invoke('sign_in_stop'); ask(); }))); try { const name = await invoke('sign_in', { provider: k }); start.account = name; shut(true); home(); } catch (e) { if (String(e)) oops(e); ask(); } }))); ask();
}

/** Fetches the new version, and opens it right where this one is. */
async function renew(show) { try { await settle(); const stop = await listen('far', e => show(Math.round(e.payload * 100) + '%')); show('0%'); await invoke('renew'); stop(); await invoke('reopen'); } catch (e) { oops(e); } }
/** Your phone, or your computer. */
const mate = bringer({ invoke, listen, tell, oops, show, shut, word, sentence, enter, make, settle, find: file => D.notes.find(n => n.file === file), visit: n => visit(n), now: { note: () => D.now, sheet: () => D.now && D.sheet(D.now), end: f => layer.end.push(f) } });
// ---- with a finger
if (touch) {
  const buzz = () => invoke('buzz').catch(() => {}), looks = [['pages', 'Pages'], ['pile', 'A pile'], ['days', 'Days']], one = () => D.mode === 'pages' && D.now && !D.now.empty;
  const thumb = hand({ buzz, done: () => draw(false),
    things: () => [['note', say('New note'), () => { sweep(); fresh(); }], ['find', say('Find'), () => find()], ...D.now && D.mode === 'pages' ? [['draw', say('Draw'), () => draw()]] : [], ...start.gifs && D.now && D.mode === 'pages' ? [['gif', say('A GIF'), () => search()]] : [], ...D.now && D.mode === 'pages' ? [['color', say('Another color'), recolor]] : [], ...one() && mate.near ? [[window.PHONE ? 'computer' : 'phone', say(window.PHONE ? 'To the computer' : 'To the phone'), () => mate.note()]] : [], ...one() && window.PHONE ? [['share', say('Share'), () => invoke('share', { title: D.now.name, text: D.now.text }).catch(oops)]] : [], ...D.now?.past?.length ? [['undo', say('Undo'), () => turn(D.now, 'past', 'future')]] : [], ...one() ? [['gone', say('Throw away'), () => bin()]] : []],
    ways: () => [['settings', say('Settings'), () => options()], ...looks.map(([id, name]) => [id, say(name), () => way(id), D.mode === id])] });
  const behind = pull({ desk: deskEl, may: () => D.mode === 'pages' && !layer && !hub.drawing && !grab && settings.when !== 'always', show: on => showSide(on) }); side.out = () => behind.out; sideEl.addEventListener('click', () => setTimeout(behind.shut));
  // The grey words are yours when you touch them.
  const keepWords = e => { if (!e.target.closest?.('#grey') || hub.posing) return; e.preventDefault(); e.stopPropagation(); if (e.type === 'pointerdown') T.take(D.sheet(D.now)); }; for (const kind of ['pointerdown', 'mousedown', 'touchstart']) addEventListener(kind, keepWords, { capture: true, passive: false });
  const away = () => { if (thumb.open) return thumb.shut(); if (layer) return layer.id === 'door' ? invoke('leave') : shut(); if (hub.drawing) return draw(false); if (behind.out) return behind.shut(); if (picked) return pick(null); if (back) { const to = back; sweep(D.now?.empty ? null : D.now); return way(to); } settle(); invoke('leave').catch(() => {}); };
  listen('back', away); listen('rest', () => settle()); listen('typing', ({ payload }) => { document.body.classList.toggle('typing', payload); if (payload) D.sheet(D.now)?.look(true); else if (!layer) document.activeElement?.blur?.(); });
  listen('given', ({ payload }) => { let n = 0; const go = () => { const note = D.notes.find(n => n.file === payload); if (note && start.account) { shut(true); visit(note, 'pages'); } else if (n++ < 40) setTimeout(go, 100); }; go(); });
}
// ---- beginning
function home() { if (!['pages', 'pile', 'days'].includes(settings.open)) delete settings.open; side(); const first = D.order()[0]; if (!D.notes.length) fresh(); else if ((settings.open ?? 'pages') === 'pages') D.open([...D.notes].sort((a, b) => b.time - a.time)[0], 'pages'); else D.go(settings.open, first); showSide(false); }
listen('changed', async () => { const { notes, gone } = await invoke('news'); for (const { file, text, time } of notes) { const was = D.notes.find(n => n.file === file); if (was) { if (was.dirty) continue; const spot = D.sheet(was)?.spot(); hub.remember(was, ''); was.read(file, text); was.base = was.text; was.time = time; D.sheet(was)?.show(); if (spot) D.sheet(was).go(spot); } else { const note = new Note({ file, text, time }); note.base = note.text; note.look.color ??= D.notes.length % COLORS.length; D.notes.push(note); } } for (const file of gone) { const note = D.notes.find(n => n.file === file); if (!note || note.dirty) continue; note.thrown = true; D.notes.splice(D.notes.indexOf(note), 1); D.sheets.get(note)?.end(); D.sheets.delete(note); if (note === D.now) { D.now = null; D.held = false; if (D.mode === 'pages') D.notes.length ? D.open(D.order()[0]) : fresh(); } } D.layout({ soft: true }); side(); });
listen('chain', ({ payload: { do: what, name } }) => { const go = () => { const n = D.notes.find(n => n.name === name); if (n) visit(n); }; tell(what === 'made' ? 'There’s a new note.' : 'Something was added.', name, go); });
listen('account', () => { start.account = null; shut(true); door(); });
for (const b of document.querySelectorAll('[data-win]')) b.onclick = async () => { if (b.dataset.win === 'close') await Promise.race([settle(), pause(1500)]); invoke(`plugin:window|${b.dataset.win}`); };
// Whatever goes wrong in here, the window opens and says so.
try {
start = await invoke('start'); settings = start.settings; speak(start.portuguese); help(); await Promise.all([200, 500, 650, 900].map(w => document.fonts.load(`${w} 40px Hanken`)));
D.begin(start.notes.map(n => { const note = new Note(n); note.base = note.text; return note; })); D.order().reverse().forEach((n, i) => { n.look.color ??= i % COLORS.length; }); apply(); if (start.account) home(); else door();
} catch (e) { console.error(e); oops(e); }
setTimeout(() => invoke('shown'));
brands().then(() => { for (const s of D.sheets.values()) s.mark(); }, () => {});
setTimeout(() => invoke('newest').then(v => { if (v && start.account && !layer) tell('There’s a new Something.', 'Get it', () => renew(far => { tell(far); clearTimeout(quiet); })); }, () => {}), 5000);
window.app = { D, hub, settle, T };
