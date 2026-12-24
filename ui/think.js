// The grey words after your cursor, the squiggle that finds a word, what it remembers, and "you wrote about this".
import { pictures } from './note.js';
import { say } from './say.js';

const bare = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), clean = t => t.replace(pictures(), '');
/** A squiggle that stands where a word should be. */
const gap = text => { const m = /(^|\s)~(?=[\s.,;:!?]|$)/.exec(text); return m ? m.index + m[1].length : -1; };

export function thinker({ invoke, D, settings, learnt, tell }) {
  const grey = document.createElement('div'); grey.id = 'grey'; let asking = 0, timer, now = null, off = 0;
  const on = () => (settings().suggest ?? 'words') !== 'nothing' && Date.now() > off;
  const drop = () => { clearTimeout(timer); asking++; now = null; grey.remove(); };
  /** Where the cursor is, when that is a place for more words. */
  function place(sheet) {
    if (sheet?.part !== sheet?.body || !sheet) return null; const s = sheet.spot(); if (!s || s.a !== s.b) return null;
    // A picture counts as one letter, so the text is cut the same way.
    const flat = sheet.note.text.replace(pictures(), '\u0001'), before = flat.slice(0, s.a), after = flat.slice(s.a); return { before, after, line: after.split('\n')[0], at: s.a };
  }
  function show(sheet) {
    const p = place(sheet); if (!p || !now) return grey.remove(); const box = sheet.in.getBoundingClientRect(), style = getComputedStyle(sheet.body), lead = parseFloat(style.lineHeight), scale = box.width / (sheet.in.offsetWidth || 1), r = sheet.rect(sheet.body);
    grey.className = now.gap ? 'gap' : ''; grey.textContent = now.text; let x = (r.x - box.left) / scale, y = (r.y - box.top) / scale - lead / 2;
    if (now.gap) { const node = [...sheet.body.childNodes].find(n => n.nodeType === 3 && gap(n.data) >= 0); if (!node) return grey.remove(); const g = document.createRange(), i = gap(node.data); g.setStart(node, i); g.setEnd(node, i + 1); const q = g.getBoundingClientRect(); x = (q.left + q.width / 2 - box.left) / scale; y = (q.top - box.top) / scale; }
    Object.assign(grey.style, { left: now.gap ? x + 'px' : '0', top: y + 'px', width: now.gap ? 'max-content' : '100%', textIndent: now.gap ? '0' : x + 'px', fontSize: style.fontSize }); if (grey.parentNode !== sheet.in) sheet.in.append(grey);
    // With more of your text below, it only gets the line it is on.
    if (!now.gap && p.after.includes('\n')) while (grey.offsetHeight > lead * 1.4 && now.text.includes(' ', 1)) { now.text = now.text.slice(0, now.text.lastIndexOf(' ')); grey.textContent = now.text; if (!now.text.trim()) { now = null; return grey.remove(); } }
  }
  async function ask(sheet) {
    const p = place(sheet); if (!p || !on()) return; const { note } = sheet, hole = gap(p.before + p.after), all = p.before + p.after; let before = p.before, after = p.after; if (hole >= 0) { before = all.slice(0, hole); after = all.slice(hole + 1); } else if (p.line.trim() || clean(before).trim().length < 4) return;
    const mine = ++asking, plain = t => t.replaceAll('\u0001', '');
    try {
      let text = await invoke('finish', { title: note.title, before: plain(before), after: plain(after) }); if (mine !== asking || !on()) return; if (hole >= 0) text = text.trim().split(/\s+/).slice(0, 3).join(' ').replace(/[.,;:!?]+$/, ''); if (!text.trim() || text.includes('~')) return;
      now = { text, note, gap: hole >= 0 }; show(sheet); grey.animate({ opacity: [0, 1] }, { duration: 160 });
    } catch (e) { e = String(e); if (/used up/.test(e)) { off = Date.now() + 36e5; tell('That’s all the suggestions for today. They’re back tomorrow.'); } else if (!/internet/.test(e)) off = Date.now() + 2e4; }
  }
  /** Tab: it becomes yours. */
  function take(sheet) {
    if (!now || now.note !== sheet?.note || !grey.isConnected) return false; const { text, gap: hole } = now; drop();
    if (hole) { const flat = sheet.note.text.replace(pictures(), '\u0001'), i = gap(flat); if (i < 0) return false; sheet.go({ part: 1, a: i, b: i + 1 }); sheet.insert(text); sheet.go({ part: 1, a: i + text.length, b: i + text.length }); } else sheet.insert(text);
    return true;
  }
  // ---- what it remembers
  let last = 0; const read = new Map();
  /** Once you are done with a note, and never all the time: it costs one of today's suggestions. */
  async function learn(note) {
    if ((settings().remember ?? 'all') !== 'all' || !note || note.thrown) return; const text = clean(note.words ?? note.text).trim(), was = read.get(note) ?? clean(note.base0 ?? ''); if (Math.abs(text.length - was.length) < 60 || Date.now() - last < 12e4) return; last = Date.now(); read.set(note, text);
    try { learnt(await invoke('learn', { text: `${note.title}\n${text}` })); } catch { read.set(note, was); }
  }
  // ---- you wrote about this. No AI: rare words that an older note has too.
  const about = document.createElement('button'); about.id = 'about'; const said = new WeakMap();
  const words = t => new Set(bare(clean(t)).match(/[\p{L}\d]{4,}/gu) ?? []); const hide = () => about.classList.remove('on');
  function older(sheet) {
    const p = place(sheet); if (!p || D.mode !== 'pages') return hide(); const { note } = sheet, mine = words(p.before.slice(-220)); if (mine.size < 2) return hide(); const others = D.notes.filter(n => n !== note && !n.empty).slice(0, 600).map(n => [n, words(`${n.title} ${n.text}`)]), seen = new Map(); for (const [, w] of others) for (const one of w) if (mine.has(one)) seen.set(one, (seen.get(one) ?? 0) + 1);
    let best = null, most = 1.6; for (const [n, w] of others) { let score = 0; for (const one of mine) if (w.has(one)) score += 1 / seen.get(one) * Math.min(1.4, one.length / 5); if (score > most) { most = score; best = n; } }
    if (!best) return hide(); if (said.get(note)?.has(best)) return; const b = document.createElement('b'); b.textContent = best.name; b.style.color = best.color[2]; about.replaceChildren(say('You wrote about this.'), ' ', b); about.note = best; about.from = note; about.classList.add('on');
  }
  return {
    about, drop, take, learn, hide,
    /** You wrote. When it is what the grey words said, they just get shorter. */
    wrote(sheet, e) {
      const typed = e?.data; if (now && !now.gap && typed && now.text.startsWith(typed) && now.text.length > typed.length) { now.text = now.text.slice(typed.length); show(sheet); clearTimeout(timer); return; }
      drop(); timer = setTimeout(() => { ask(sheet); older(sheet); }, gap(sheet.note.text) >= 0 ? 700 : 330);
    },
    moved(sheet) { if (now && (!place(sheet) || now.note !== sheet.note)) drop(); },
    went(note) { hide(); if (about.from && about.note) { if (!said.has(about.from)) said.set(about.from, new Set()); said.get(about.from).add(about.note); } about.from = null; learn(note); },
  };
}
