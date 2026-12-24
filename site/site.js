// One black line goes through the whole page: it is the logo, then the cursor, what you draw, the frame of the app, and the logo again.
import { arrive, between, path, shapes } from './line.js';
import { clamp, each, mix, still } from './app/spring.js';
import { stand } from './stand.js';

const $ = id => document.getElementById(id), html = document.documentElement, make = (kind, name = '', text = '') => { const e = document.createElement(kind); e.className = name; e.textContent = text; return e; };
const PT = { 'Notes that remember you.': 'Notas que lembram de você.', 'Go on. This page will remember it.': 'Vai lá. Esta página vai lembrar.', 'Now draw something.': 'Agora desenhe algo.', 'Again': 'De novo', 'Pile': 'Pilha', 'Pages': 'Páginas', 'Days': 'Dias', 'This is the real app. Move the papers, write on them.': 'Este é o app de verdade. Mova os papéis, escreva neles.', 'Coming soon.': 'Em breve.', 'For Windows and Android.': 'Para Windows e Android.', 'Terms': 'Termos',
  'Your notes are plain files on your computer. To finish a sentence, the app sends that note and the few things it knows about you. We don’t keep them.': 'Suas notas são arquivos comuns no seu computador. Para terminar uma frase, o app envia aquela nota e as poucas coisas que sabe de você. A gente não guarda nada disso.',
  'I like': 'Eu gosto de', 'You like': 'Você gosta de', 'popcorn': 'pipoca', 'And you drew this.': 'E você desenhou isto.', 'Only this browser knows.': 'Só este navegador sabe.', 'Forget it': 'Esquece isso', 'Forgotten.': 'Esquecido.', 'You didn’t tell me yet.': 'Você ainda não me contou.', 'Something. Notes that remember you.': 'Something. Notas que lembram de você.' };
const pt = navigator.language.toLowerCase().startsWith('pt'), say = t => pt ? PT[t] ?? t : t; if (pt) { html.lang = 'pt-BR'; document.title = say(document.title); for (const e of document.querySelectorAll('[data-t]')) e.textContent = say(e.dataset.t); }
const mind = { get: () => { try { return JSON.parse(localStorage.something ?? '{}'); } catch { return {}; } }, set: more => { try { localStorage.something = JSON.stringify({ ...mind.get(), ...more }); } catch {} } }, first = mind.get();

// ---- you write, and the grey word is taken with Tab
const like = $('like'), fill = make('span', 'fill'), ghost = make('span', 'ghost'), grey = make('span', 'grey', say('popcorn')), box = make('input'), key = make('button', 'key', matchMedia('(hover: none)').matches ? '↵' : 'Tab'), wrap = make('span', 'wrap');
box.maxLength = 18; box.spellcheck = false; box.autocomplete = 'off'; box.setAttribute('aria-label', say('I like')); box.value = first.like ?? ''; fill.append(ghost, grey, box); wrap.append(fill, key); like.append(say('I like') + ' ', wrap);
const rest = () => { const word = say('popcorn'), has = box.value; return word.startsWith(has.toLowerCase()) ? word.slice(has.length) : ''; };
function wrote() { ghost.textContent = box.value; grey.textContent = rest(); key.classList.toggle('off', !grey.textContent); mind.set({ like: box.value.trim() }); told(); }
function take() { if (!grey.textContent) return; box.value += grey.textContent; wrote(); box.focus({ preventScroll: true }); }
box.oninput = wrote; key.onclick = take; box.onkeydown = e => { if (e.key === 'Tab' && !e.shiftKey && grey.textContent) { e.preventDefault(); take(); } else if (e.key === 'Enter') box.blur(); };

// ---- you draw. Lines are kept as parts of the paper's width.
const paper = $('paper'), mine = $('mine'), yours = $('yours'); let lines = first.lines ?? [], pen = null, tip = null;
const thick = () => clamp(innerWidth * .009, 6, 15), draw = (svg, k, dx = 0, dy = 0, color) => svg.replaceChildren(...lines.map(l => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', path((l.length < 3 ? [l[0], l[0], l[0]] : l).map(([x, y]) => [x * k + dx, y * k + dy]))); p.setAttribute('stroke-width', thick() * Math.min(1, k / (paper.clientWidth || 1))); if (color) p.style.stroke = color; return p; }));
const spot = e => { const r = paper.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.width]; };
function drew() { draw(mine, paper.clientWidth); $('again').classList.toggle('on', !!lines.length); const all = lines.flat(); yours.classList.toggle('on', !!all.length); if (all.length) { const xs = all.map(p => p[0]), ys = all.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y, k = Math.min(yours.clientWidth / (w || 1), (innerHeight * .36) / (h || 1), paper.clientWidth); draw(yours, k, -x * k + thick() / 2, -y * k + thick() / 2); } told(); }
paper.onpointerdown = e => { if (e.button) return; e.preventDefault(); paper.setPointerCapture(e.pointerId); pen = [spot(e)]; lines.push(pen); tip = pen[0]; drew(); };
paper.onpointermove = e => { if (!pen) return; for (const one of e.getCoalescedEvents?.() ?? [e]) { const p = spot(one), l = pen.at(-1); if (Math.hypot(p[0] - l[0], p[1] - l[1]) > .004) pen.push(p.map(v => Math.round(v * 1e4) / 1e4)); } tip = pen.at(-1); draw(mine, paper.clientWidth); };
paper.onpointerup = paper.onpointercancel = () => { if (!pen) return; pen = null; mind.set({ lines }); drew(); };
$('again').onclick = () => { lines = []; tip = null; mind.set({ lines }); drew(); };

// ---- it remembers
const you = $('you'), kept = $('kept'); let words;
function told() { if (!words) { words = make('span', 'grey'); words.style.transition = 'color .8s'; } const it = box.value.trim(); you.replaceChildren(it ? say('You like') + ' ' : '', words); words.textContent = it ? it + '.' : say('You didn’t tell me yet.'); const forget = make('button', '', say('Forget it')); forget.style.color = '#000'; forget.onclick = () => { try { localStorage.removeItem('something'); } catch {} box.value = ''; lines = []; tip = null; wrote(); try { localStorage.removeItem('something'); } catch {} drew(); kept.textContent = say('Forgotten.'); }; kept.replaceChildren(...it || lines.length ? [`${lines.length ? say('And you drew this.') + ' ' : ''}${say('Only this browser knows.')} `, forget] : []); }

// ---- the app itself, in its own page
const app = $('window'); let inside;
function begin() { if (inside) return; inside = make('iframe'); inside.title = 'Something'; inside.src = '/something/app/index.html'; inside.onload = () => { const from = performance.now(), wait = setInterval(() => { const a = inside.contentWindow.app; if (!a?.D?.now && performance.now() - from < 9000) return; clearInterval(wait); way('pile'); setTimeout(() => app.classList.add('in'), 260); }, 60); }; app.prepend(inside); }
stand(() => ({ pt, like: box.value.trim() }));
function way(name) { for (const b of $('ways').children) b.classList.toggle('on', b.dataset.way === name); inside?.contentWindow.dispatchEvent(new inside.contentWindow.KeyboardEvent('keydown', { key: { pages: '1', pile: '2', days: '3' }[name], ctrlKey: true })); }
$('ways').onclick = e => { const b = e.target.closest('button'); if (b) { begin(); way(b.dataset.way); } }; $('cover').onpointerdown = () => app.classList.add('go'); document.addEventListener('pointerdown', e => { if (!app.contains(e.target)) app.classList.remove('go'); });
new IntersectionObserver(([e]) => { if (e.isIntersecting) begin(); }, { rootMargin: '120% 0px' }).observe(app); new IntersectionObserver(([e]) => { you.classList.toggle('know', e.isIntersecting); }, { threshold: .9 }).observe(you);

// ---- the line
const line = $('line').firstElementChild, stops = ['top', 'say', 'draw', 'app', 'back', 'end'].map($), rect = e => e.getBoundingClientRect(), size = e => parseFloat(getComputedStyle(e).fontSize); let caret = null, blink = 0, held = 0, since = 0, round = 38;
const where = {
  top: () => shapes.me(rect($('me'))), end: () => shapes.me(rect($('logo'))),
  say() { const r = rect(ghost), h = size(like); caret = caret == null ? r.right : mix(caret, r.right, .28); return shapes.bar(caret + h * (box.value ? .1 : 0), r.top + r.height / 2 + h * .02, h * .9); },
  draw() { const r = rect(paper), s = Math.min(r.width * .42, r.height * .44), a = shapes.flower(r.left + r.width / 2, r.top + r.height * .5, s, thick()); held = clamp(held + (tip ? .07 : -.05)); if (!held || !tip) return a; const k = 1 - (1 - held) ** 3, x = r.left + tip[0] * r.width, y = r.top + tip[1] * r.width; return { thick: a.thick, at: a.at.map(p => [mix(p[0], x, k), mix(p[1], y, k)]) }; },
  app: () => shapes.frame(rect(app), round, clamp(innerWidth * .008, 6, 11)),
  back() { const all = words.getClientRects(), r = all[all.length - 1] ?? rect(words), h = size(you); return shapes.bar(r.right + h * .12, r.top + r.height / 2 + h * .02, h * .9); },
};
let tops = []; const measure = () => { const most = html.scrollHeight - innerHeight; tops = stops.map(s => clamp(s.offsetTop + s.offsetHeight / 2 - innerHeight / 2, 0, most)); round = parseFloat(getComputedStyle(app).borderRadius); $('line').setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`); drew(); };
let old = '', start = null;
function frame(ms) {
  const y = scrollY, W = innerWidth, H = innerHeight; let i = 0; while (i < tops.length - 2 && y > tops[i + 1]) i++;
  const a = tops[i], b = tops[i + 1], edge = Math.min(H * .2, (b - a) * .2), k = clamp((y - a - edge) / (b - a - 2 * edge)), one = stops[i].id, two = stops[i + 1].id; let now;
  if (start == null) return; const came = still.matches ? 1 : (ms - start) / 1900;
  if (came < 1 && !i && !k) now = arrive(where.top(), came, W, H, H * .52); else now = still.matches ? where[k < .5 ? one : two]() : k <= 0 ? where[one]() : k >= 1 ? where[two]() : between(where[one](), where[two](), k, W, H);
  // A cursor that stands still blinks.
  const rests = k <= 0 && (one === 'say' || one === 'back') ? caret + box.value : k >= 1 && (two === 'say' || two === 'back') ? caret + box.value : null; if (rests == null || rests !== blink) { blink = rests; since = ms; } const dim = rests == null || still.matches ? 1 : .5 + .5 * Math.cos(Math.max(0, ms - since - 500) / 1060 * Math.PI * 2);
  const d = path(now.at) + now.thick.toFixed(2) + dim.toFixed(2); if (d === old) return; old = d; line.setAttribute('d', path(now.at)); line.setAttribute('stroke-width', now.thick.toFixed(2)); line.style.opacity = dim < .999 ? dim.toFixed(3) : 1;
}
wrote(); await document.fonts.load('650 100px Hanken'); measure(); new ResizeObserver(measure).observe(document.body); addEventListener('resize', measure); each(ms => { start ??= ms; frame(ms); }); html.classList.remove('wait'); setTimeout(begin, 2600);
