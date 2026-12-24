// One note you can see: its name, its text, what is stuck on it and the living cursor.
import { Body, clamp, each, still } from './spring.js';
import { film, picture, pictures } from './note.js';
import { kept } from './wall.js';
import { day, say } from './say.js';
import { svg } from './squiggle.js';
import { brand } from './brands.js';

const make = (kind, name, to) => { const e = document.createElement(kind); e.className = name; to?.append(e); return e; };
export function media(src, name = '') {
  const e = document.createElement(film(src) ? 'video' : 'img'); if (film(src)) Object.assign(e, { muted: true, loop: true, autoplay: true, playsInline: true }); else { e.alt = name; e.draggable = false; }
  e.src = kept(src); e.dataset.src = src; e.dataset.name = name; return e;
}
const round = n => Math.round(n * 1000) / 1000;

export class Sheet {
  constructor(note, hub) {
    this.note = note; this.hub = hub; this.was = {}; const el = this.el = make('section', 'sheet'); el.sheet = this;
    this.day = make('div', 'day', el); this.in = make('div', '', el); this.in.style.position = 'absolute'; this.name = make('div', 'name', this.in); this.body = make('div', 'body', this.in);
    this.ink = svg('svg', { class: 'ink', viewBox: '0 0 100 100' }, this.in); this.cur = svg('svg', { class: 'cur' }, el); this.line = svg('path', {}, this.cur); this.at = { x: 0, y: 0, h: 0 }; this.wave = 0;
    for (const e of [this.name, this.body]) { e.contentEditable = 'plaintext-only'; if (e.contentEditable !== 'plaintext-only') e.contentEditable = 'true'; e.spellcheck = false; e.addEventListener('beforeinput', ev => this.before(ev)); e.addEventListener('input', ev => this.input(ev)); e.addEventListener('paste', ev => this.paste(ev)); e.addEventListener('compositionstart', () => { this.typing = true; }); e.addEventListener('compositionend', () => { this.typing = false; setTimeout(() => this.mark()); }); e.addEventListener('keydown', ev => this.key(ev)); }
    this.name.dataset.say = say('Name'); this.body.dataset.say = say('Write something.');
    this.move = new Body({ x: 0, y: 0, w: 100, h: 100, r: 0, rad: 0, px: 0, py: 0, ts: 40, gap: 0, bs: 20, cw: 100, k: 0, o: 1, s: 1 }, at => this.apply(at)); this.where = new Body({ x: 0, y: 0, h: 0 }, at => { this.at = at; this.draw(); }); this.show();
  }
  /** Puts what the note says on the page. */
  show() {
    const { note } = this; if (this.name.textContent !== note.title) this.name.textContent = note.title;
    if (this.read() !== note.text || !this.body.firstChild) { const out = []; let at = 0; for (const m of note.text.matchAll(pictures())) { if (m.index > at) out.push(note.text.slice(at, m.index)); const e = media(m[2], m[1]); e.classList.add('gif'); e.contentEditable = 'false'; out.push(e); at = m.index + m[0].length; } if (at < note.text.length) out.push(note.text.slice(at)); this.body.replaceChildren(...out, document.createElement('br')); }
    this.tidy(); this.dress();
  }
  dress() {
    const { note, el } = this, [paper, ink, line] = note.color; el.style.setProperty('--paper', paper); this.inks = [line, ink]; this.day.textContent = day(note.at); this.tone();
    const all = note.look.stuck ?? []; this.stuck ??= new Map(); for (const [one, e] of this.stuck) if (!all.includes(one)) { e.remove(); this.stuck.delete(one); }
    for (const one of all) { let e = this.stuck.get(one); if (!e) { e = media(one.src, one.name); e.classList.add('stuck'); e.one = one; e.sheet = this; this.in.append(e); this.stuck.set(one, e); } this.place(one, e); }
    const lines = note.look.ink ?? []; while (this.ink.childNodes.length > lines.length) this.ink.lastChild.remove(); lines.forEach((l, i) => { const p = this.ink.childNodes[i] ?? svg('path', {}, this.ink); p.setAttribute('d', l); });
  }
  place(one, e = this.stuck.get(one)) { e.style.cssText = `left:${one.x * 100}%;top:${one.y}em;width:${one.w}em;transform:translate(-50%,-50%) rotate(${one.r ?? 0}deg)`; }
  tone() { const dark = this.move.at.k < .5; this.el.style.setProperty('--fg', dark ? '#fff' : this.inks[1]); this.c = this.inks[dark ? 0 : 1]; this.el.style.setProperty('--c', this.c); this.line.setAttribute('stroke', this.c); this.ink.setAttribute('stroke', this.c); this.mark(); }
  /** Companies get their colors. */
  mark() { const dark = this.move.at.k < .5, busy = this.typing, was = this.part && !busy && this.spot(), many = was && this.part.childNodes.length; for (const part of ['name', 'body']) (this.marks ??= {})[part] = brand(this[part], dark, this.marks[part], busy); this.el.classList.toggle('paper', !dark); if (was && this.part.childNodes.length !== many) this.go(was); }
  /** Where and how big it is right now. Only what changed is touched. */
  apply(at) {
    const { el, was } = this, set = (key, value, go) => { if (was[key] !== value) { was[key] = value; go(value); } }, px = n => Math.round(n * 100) / 100 + 'px';
    set('t', `translate(${px(at.x)},${px(at.y)}) rotate(${round(at.r)}deg) scale(${round(at.s)})`, v => { el.style.transform = v; }); set('w', px(at.w), v => { el.style.width = v; }); set('h', px(at.h), v => { el.style.height = v; }); set('rad', px(Math.max(0, at.rad)), v => { el.style.borderRadius = v; }); set('o', round(clamp(at.o)), v => { el.style.opacity = v; });
    set('k', round(clamp(at.k)), v => { el.style.backgroundColor = `color-mix(in oklab, var(--paper) ${v * 100}%, #0000)`; }); set('sh', round(clamp(at.rad / 34) * clamp(at.k)), v => { el.style.boxShadow = v ? `0 24px 60px -14px rgba(0,0,0,${.6 * v})` : ''; }); set('dark', at.k < .5, () => this.tone());
    const s = this.in.style; set('px', px(at.px), v => { s.left = v; }); set('py', px(at.py), v => { s.top = v; }); set('cw', px(at.cw), v => { s.width = v; }); set('bs', px(at.bs), v => { s.fontSize = v; }); set('ts', px(at.ts), v => { this.name.style.fontSize = v; }); set('gap', px(at.gap), v => { this.name.style.marginBottom = v; }); set('day', `${px(at.px)} ${px(at.py - at.bs * 1.3)} ${px(at.bs * .76)}`, () => { this.day.style.left = px(at.px); this.day.style.top = px(at.py - at.bs * 1.3); this.day.style.fontSize = px(at.bs * .76); });
    if (this.on) this.look(true);
  }
  get tall() { let h = this.in.offsetHeight; for (const one of this.note.look.stuck ?? []) h = Math.max(h, (one.y + one.w / 2) * this.move.at.bs); if (this.note.look.ink?.length) h = Math.max(h, this.ink.getBBox().height / 100 * this.move.at.bs + this.ink.getBBox().y / 100 * this.move.at.bs); return h; }

  // ---- the text
  read() { let out = ''; for (const c of this.body.childNodes) out += c.nodeType === 3 ? c.data : c.dataset?.src ? picture(c.dataset.src, c.dataset.name) : c.nodeName === 'BR' ? '' : c.textContent; return out; }
  /** One empty end, so that the last line can be stood on. A picture alone on its line is a big one. */
  tidy() {
    const { body } = this; for (const br of body.querySelectorAll('br')) if (br !== body.lastChild) br.remove(); if (body.lastChild?.nodeName !== 'BR') body.append(document.createElement('br'));
    for (const e of body.querySelectorAll('.gif')) { const a = e.previousSibling, b = e.nextSibling; e.classList.toggle('big', (!a || a.nodeType === 3 && /\n\s*$/.test(a.data)) && (!b || b.nodeName === 'BR' || b.nodeType === 3 && /^\s*\n/.test(b.data))); } body.classList.toggle('empty', body.childNodes.length < 2 && !body.textContent);
  }
  get part() { return this.body.contains(document.activeElement) ? this.body : this.name.contains(document.activeElement) ? this.name : null; }
  /** Your place, counted from the start. A picture counts as one letter. */
  spot() {
    const part = this.part, sel = getSelection(); if (!part || !sel.rangeCount) return null; const r = sel.getRangeAt(0), count = (node, off) => { const g = document.createRange(); g.selectNodeContents(part); try { g.setEnd(node, off); } catch { return 0; } const c = g.cloneContents(); return c.textContent.length + c.querySelectorAll('[data-src]').length; };
    return { part: part === this.body ? 1 : 0, a: count(r.startContainer, r.startOffset), b: count(r.endContainer, r.endOffset) };
  }
  go(spot = { part: 1, a: 1e9, b: 1e9 }) {
    const part = spot.part ? this.body : this.name, find = n => { for (const c of part.childNodes) { const l = c.nodeType === 3 ? c.length : c.dataset?.src ? 1 : 0; if (n <= l && c.nodeType === 3) return [c, n]; if (n < l) return [part, [...part.childNodes].indexOf(c)]; n -= l; if (c.nodeName === 'BR') return [part, [...part.childNodes].indexOf(c)]; } return [part, part.childNodes.length]; };
    part.focus({ preventScroll: true }); getSelection().setBaseAndExtent(...find(spot.a), ...find(spot.b)); this.look(true);
  }
  before(e) {
    const { inputType: kind } = e; if (kind.startsWith('history')) { e.preventDefault(); return; } if (this.hub.drawing) return e.preventDefault();
    if (kind === 'insertParagraph' || kind === 'insertLineBreak') { e.preventDefault(); if (this.part === this.name) this.go({ part: 1, a: 0, b: 0 }); else this.insert('\n'); return; }
    if (kind.startsWith('format')) return e.preventDefault();
    // Behind a logo stands the letter you mean.
    if (kind === 'deleteContentBackward') { const s = getSelection(), n = s.focusNode, l = s.isCollapsed && (n.nodeType === 3 ? s.focusOffset ? null : n.previousSibling : n.childNodes[s.focusOffset - 1]), t = l?.dataset?.logo && l.previousSibling; if (t?.nodeType === 3 && t.length) { e.preventDefault(); l.remove(); s.collapse(t, t.length); document.execCommand('delete'); return; } } this.hub.remember(this.note, /^(insertText|insertComposition|delete)/.test(kind) ? kind.slice(0, 6) + (/\s/.test(e.data ?? '') ? ' ' : '') : '');
  }
  input(e) {
    if (this.part === this.name && /\n/.test(this.name.textContent)) this.name.textContent = this.name.textContent.replace(/\n/g, ' '); if (this.name.firstChild?.nodeName === 'BR') this.name.replaceChildren();
    this.tidy(); this.note.title = this.name.textContent; this.note.text = this.read(); this.mark(); this.stir(); this.hub.wrote(this, e);
  }
  /** Text or a picture, where the cursor is. */
  insert(what) {
    this.hub.remember(this.note, ''); if (this.part !== this.body) this.go(); const r = getSelection().getRangeAt(0); r.deleteContents(); const br = this.body.lastChild; if (br?.nodeName === 'BR' && r.startContainer === this.body && r.startOffset === this.body.childNodes.length) r.setStartBefore(br), r.collapse(true);
    const one = typeof what === 'string' ? document.createTextNode(what) : what; r.insertNode(one); this.body.normalize(); const spot = one.isConnected && one.nodeType !== 3 ? [...this.body.childNodes].indexOf(one) + 1 : null; if (spot !== null) getSelection().collapse(this.body, spot); else { getSelection().collapseToEnd?.(); }
    this.input();
  }
  async paste(e) {
    e.preventDefault(); const files = [...e.clipboardData.files].filter(f => /^(image|video)\//.test(f.type)); if (files.length && this.part === this.body) return this.hub.bring(files, { sheet: this });
    const text = e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n'); if (!text) return; if (this.part === this.name) { this.hub.remember(this.note, ''); const s = this.spot(), t = this.name.textContent, more = text.replace(/\s+/g, ' '); this.name.textContent = t.slice(0, s.a) + more + t.slice(s.b); this.go({ part: 0, a: s.a + more.length, b: s.a + more.length }); this.input(); } else this.insert(text);
  }
  key(e) {
    if (e.isComposing) return;
    // A logo is no letter: the arrows walk past it.
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const sel = getSelection(), n = sel.focusNode, right = e.key === 'ArrowRight', l = n?.nodeType === 3 && sel.focusOffset === (right ? n.length : 0) && (right ? n.nextSibling : n.previousSibling), t = l?.dataset?.logo && (right ? l.nextSibling : l.previousSibling); if (t?.nodeType === 3) sel.setBaseAndExtent(...(e.shiftKey ? [sel.anchorNode, sel.anchorOffset] : [t, right ? 0 : t.length]), t, right ? 0 : t.length); }
    if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Tab') { e.preventDefault(); if (!e.shiftKey) this.hub.tab(this); return; } const s = this.spot(), one = s && s.a === s.b; if (!one || e.shiftKey) return; const inName = !s.part;
    if (inName && (e.key === 'ArrowDown' || e.key === 'ArrowRight' && s.a >= this.name.textContent.length)) { e.preventDefault(); this.go({ part: 1, a: 0, b: 0 }); }
    else if (!inName && (s.a === 0 && ['ArrowLeft', 'Backspace'].includes(e.key) || e.key === 'ArrowUp' && this.rect(this.body).y < this.body.getBoundingClientRect().top + this.move.at.bs * 1.5)) { e.preventDefault(); this.go({ part: 0, a: 1e9, b: 1e9 }); }
  }

  // ---- the cursor
  /** Where you stand on the window: left, middle of the line, and how tall. */
  rect(part) {
    const sel = getSelection(), size = parseFloat(getComputedStyle(part).fontSize), out = (x, y) => ({ x, y, h: size * (part === this.name ? .92 : 1.12) }), box = part.getBoundingClientRect(); if (!sel.rangeCount) return out(box.left, box.top + size * .6);
    let node = sel.focusNode, off = sel.focusOffset; if (!part.contains(node)) return out(box.left, box.top + size * .6); const letter = (n, i) => { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1); const all = r.getClientRects(); return all[all.length - 1]; };
    if (node.nodeType === 3 && off === node.length) { off = [...node.parentNode.childNodes].indexOf(node) + 1; node = node.parentNode; }
    if (node.nodeType === 3) { const r = letter(node, off); if (r) return out(r.left, r.top + r.height / 2); if (off && node.data[off - 1] !== '\n') { const b = letter(node, off - 1); if (b) return out(b.right, b.top + b.height / 2); } }
    const next = node.childNodes[off], prev = node.childNodes[off - 1]; if (next?.nodeType === 3 && next.length) { const r = letter(next, 0); if (r) return out(r.left, r.top + r.height / 2); }
    if (prev?.nodeType === 3 && prev.length && !prev.data.endsWith('\n')) { const r = letter(prev, prev.length - 1); if (r) return out(r.right, r.top + r.height / 2); }
    if (next?.getBoundingClientRect && next.nodeName !== 'BR') { const r = next.getBoundingClientRect(); return out(r.left - size * .12, r.top + r.height / 2); } if (prev?.dataset?.src) { const r = prev.getBoundingClientRect(); return out(r.right + size * .16, r.top + r.height / 2); }
    if (next?.nodeName === 'BR') { const r = next.getBoundingClientRect(); if (r.height) return out(r.left, r.top + r.height / 2); } return out(box.left, box.top + size * (part === this.name ? .55 : .75));
  }
  /** Goes to where you are. `now` is without the way there. */
  look(now) {
    const part = this.part; if (!part && this.hub.posing) return; this.cur.style.display = part && !this.hub.drawing ? '' : 'none'; if (!part) return; const k = this.hub.scale; const box = this.el.getBoundingClientRect(), r = this.rect(part), to = { x: (r.x - box.left) / k, y: (r.y - box.top) / k, h: r.h };
    if (now || !this.at.h || Math.abs(to.y - this.at.y) > 4 && Math.abs(to.x - this.at.x) > 300) { this.where.end(); this.where.put(to); } else this.where.go(to, { stiff: 1500, loose: .9 }); return r;
  }
  stir() { this.wave = .24; this.stirring ??= each((ms, step) => { this.t = ms / 1000; this.wave *= Math.exp(-step * 3.2); if (this.wave < .01) this.wave = 0; this.draw(); if (!this.wave) { this.stirring = null; return false; } }); this.cur.style.animation = 'none'; clearTimeout(this.rest); this.rest = setTimeout(() => { this.cur.style.animation = ''; }, 600); }
  draw() {
    const { h } = this.at, x = 0, y = 0, kind = this.hub.cursor(), size = h / 1.12, w = kind === 'line' ? Math.max(3, size * .16) : kind === 'marker' ? size * .5 : size * .34; let d = '';
    if (kind === 'dot') d = `M${x + w * .7} ${y + size * .3 - this.wave * size * 1.2 * Math.abs(Math.sin(this.t * 14 || 0))}h.01`; else for (let i = 0, n = 18; i <= n; i++) { const k = i / n, bend = still.matches ? 0 : Math.sin(k * 9.4 + (this.t ?? 0) * 15) * this.wave * Math.sin(k * Math.PI) ** .6 * h * .15; d += `${i ? 'L' : 'M'}${(x + w * .75 + bend).toFixed(2)} ${(y - h / 2 + w / 2 + k * (h - w)).toFixed(2)}`; }
    // The drawing itself is moved, not the line in it: older Android draws what is far from the corner of a drawing in the wrong place.
    this.cur.style.transform = `translate(${this.at.x.toFixed(2)}px, ${this.at.y.toFixed(2)}px)`; this.line.setAttribute('d', d); this.line.setAttribute('stroke-width', w); this.cur.classList.toggle('mark', kind === 'marker');
  }
  get on() { return this.el.classList.contains('on'); }
  end() { for (const list of Object.values(this.marks ?? {})) for (const [p, r] of list) p.delete(r); this.move.end(); this.where.end(); this.wave = 0; clearTimeout(this.rest); this.el.remove(); }
}
