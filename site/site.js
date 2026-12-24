// The same eight papers go through the whole page. Every scene only says where they are, and they go there on springs.
import { clamp, each, mix, pause, still } from './app/spring.js';
import { COLORS, NAMES } from './app/own.js';
const PT = { 'Notes that remember you.': 'Notas que lembram de você.', 'It finishes your sentences.': 'Ele termina suas frases.', 'You wrote once that Leo has the projector. It remembers, and waits in grey until you press Tab.': 'Você escreveu uma vez que o projetor é do Leo. Ele lembra, e espera em cinza até você apertar Tab.', 'You wrote once that Leo has the projector. It remembers, and waits in grey until you tap it.': 'Você escreveu uma vez que o projetor é do Leo. Ele lembra, e espera em cinza até você tocar.', 'Names wear their colors.': 'Nomes vestem suas cores.', 'More than 5,000 companies. You just write.': 'Mais de 5.000 empresas. É só escrever.', 'Make a mess.': 'Pode bagunçar.', 'Your notes are paper. Grab one and throw it.': 'Suas notas são papel. Pegue uma e jogue.', 'Or go back a few days.': 'Ou volte uns dias.', 'Everything you wrote, in the order you lived it.': 'Tudo o que você escreveu, na ordem em que viveu.', 'Hand it to your phone.': 'Passe para o celular.', 'Straight from one to the other, over your Wi-Fi or a cable.': 'Direto de um para o outro, pelo seu Wi-Fi ou por um cabo.', 'Coming soon.': 'Em breve.', 'Free, for Windows and Android.': 'Grátis, para Windows e Android.', 'Terms': 'Termos',
  'Your notes are plain files on your computer. To finish a sentence, the app sends that note and the few things it knows about you. We don’t keep them.': 'Suas notas são arquivos simples no seu computador. Para terminar uma frase, o app envia essa nota e as poucas coisas que sabe sobre você. Nós não guardamos nada disso.', 'Something. Notes that remember you.': 'Something. Notas que lembram de você.' };
const html = document.documentElement, pt = navigator.language.toLowerCase().startsWith('pt'), say = (en, br) => pt ? br ?? PT[en] ?? en : en;
if (matchMedia('(pointer: coarse)').matches) { html.classList.add('touch'); for (const e of document.querySelectorAll('[data-t*="press Tab"]')) e.textContent = e.dataset.t = e.dataset.t.replace('press Tab', 'tap it'); }
if (pt) { html.lang = 'pt-BR'; document.title = say(document.title); for (const e of document.querySelectorAll('[data-t]')) e.textContent = say(e.dataset.t); }
const stage = document.getElementById('stage'), make = (tag, name = '', text = '', into) => { const e = document.createElement(tag); e.className = name; e.textContent = text; into?.append(e); return e; };

// ---- what is written on them
const WRITTEN = [
  [2, say('Movie night', 'Noite de filme'), null, say('Today', 'Hoje')],
  [0, say('Groceries', 'Mercado'), say('Milk, eggs, the bread with the seeds. Popcorn, twice.', 'Leite, ovos, aquele pão com sementes. Pipoca, duas vezes.'), say('Yesterday', 'Ontem')],
  [7, say('Beach trip', 'Praia'), say('Leave at seven, before the traffic wakes up.', 'Sair às sete, antes que o trânsito acorde.'), say('Tuesday', 'Terça')],
  [3, say('Song ideas', 'Ideias de música'), say('Slow start. Then everything at once.', 'Começa devagar. Depois, tudo de uma vez.'), say('Monday', 'Segunda')],
  [4, say('Gym plan', 'Treino'), say('Legs. Yes, today. No, really.', 'Perna. Sim, hoje. É sério.'), say('Sunday', 'Domingo')],
  [5, say('Dad’s gift', 'Presente do pai'), say('He said “nothing”. So: headphones.', 'Ele disse “nada”. Então: fones.'), say('Saturday', 'Sábado')],
  [1, say('Friday', 'Sexta'), null, say('Friday', 'Sexta')],
  [6, say('Keys', 'Chaves'), say('In the blue bowl. They are always in the blue bowl.', 'Na tigela azul. Estão sempre na tigela azul.'), say('Thursday', 'Quinta')]];
const KEYS = ['x', 'y', 'z', 's', 'r', 'a', 'b', 'o'], GONE = { x: 0, y: 0, z: 0, s: .4, r: 0, a: 0, b: 0, o: 1 };
/** Something on the stage. It chases where it should be. */
class Actor {
  constructor(el, quick) { this.el = el; this.quick = quick; this.at = { ...GONE, y: innerHeight, s: .3 }; this.v = Object.fromEntries(KEYS.map(k => [k, 0])); this.off = { x: 0, y: 0, vx: 0, vy: 0, r: 0 }; this.top = 0; }
  step(to, d) { const damp = 2 * .82 * Math.sqrt(this.quick); for (const k of KEYS) { if (still.matches) { this.at[k] = to[k]; continue; } this.v[k] += ((to[k] - this.at[k]) * this.quick - this.v[k] * damp) * d; this.at[k] += this.v[k] * d; } }
  draw() { const { x, y, z, s, r, a, b, o } = this.at, f = this.off; this.el.style.transform = `translate3d(${(x + f.x).toFixed(2)}px,${(y + f.y).toFixed(2)}px,${z.toFixed(1)}px) rotateX(${a.toFixed(2)}deg) rotateY(${b.toFixed(2)}deg) rotate(${(r + f.r).toFixed(2)}deg) scale(${Math.max(.01, s).toFixed(4)})`; this.el.style.opacity = clamp(o).toFixed(3); }
}
const papers = WRITTEN.map(([color, title, text, day], i) => { const el = make('div', 'paper', '', stage), [paper, ink, line] = COLORS[color]; el.style.cssText = `--paper:${paper};--ink:${ink};--line:${line}`; make('b', '', title, el); make('div', '', text ?? '', el); make('small', '', day, el); return new Actor(el, 62 + (i * 37 % 5) * 9); });
const thing = (name, wall) => { const el = make('div', 'thing ' + name, '', stage); if (name === 'pc') make('div', 'foot', '', el); make('i', '', '', make('div', 'screen', '', el)).style.backgroundImage = `url(/something/app/${wall}.jpg)`; return new Actor(el, 70); };
const pc = thing('pc', 'mountain'), phone = thing('phone', 'rain');

// ---- the one that gets finished
const first = papers[0].el, line = first.children[1], START = say('Saturday at eight, my place. Everybody brings one snack.', 'Sábado às oito, aqui em casa. Cada um traz um lanche.'), ON = say(' Leo will bring', ' O Leo vai trazer');
const before = document.createTextNode(START), cursor = make('i', 'cursor'), grey = make('span', 'grey', say(' the projector.', ' o projetor.')), tab = make('span', 'tab', 'Tab'); line.append(before, cursor, grey, tab);
let turn = 0, waiting = false; const take = () => { if (!waiting) return; waiting = false; first.classList.add('taken'); grey.after(cursor); };
async function write() {
  const mine = ++turn, off = () => mine !== turn; first.classList.remove('on', 'taken'); grey.before(cursor); before.data = START; waiting = false; await pause(700); first.classList.add('typing');
  for (let i = 1; i <= ON.length; i++) { if (off()) return; before.data = START + ON.slice(0, i); await pause(38 + (i * 31 % 5) * 11); } first.classList.remove('typing'); await pause(260); if (off()) return; first.classList.add('on'); waiting = true; await pause(2600); if (!off()) take();
}
addEventListener('keydown', e => { if (e.key === 'Tab' && waiting) { e.preventDefault(); take(); } });

// ---- the one with names in it
const friday = papers[6].el; { const box = friday.children[1], own = { "McDonald's": '#a8231b', Spotify: '#0b6b33', DotMoon: 'inherit' }; let n = 0;
  for (const part of say("Lunch at {McDonald's}, then the new {Spotify} list, loud. Show Ana what {DotMoon} made.", "Almoço no {McDonald's}, depois a lista nova do {Spotify}, bem alto. Mostrar pra Ana o que a {DotMoon} fez.").split(/[{}]/)) { const known = NAMES[part]; if (!known) { box.append(part); continue; }
    const s = make('span', 'name', '', box); s.style.cssText = `--own:${own[part]};--wait:${.35 + n++ * .32}s`; if (known.art[0] === '<') { const i = new Image(); i.alt = ''; i.src = 'data:image/svg+xml,' + encodeURIComponent(known.art); s.append(i); } else s.innerHTML = `<svg viewBox="0 0 24 24">${known.art.split('|').map(p => { const at = p.indexOf(':'); return `<path fill="#${p.slice(0, at)}" d="${p.slice(at + 1)}"/>`; }).join('')}</svg>`;
    if (part === 'DotMoon') { s.append('Dot'); make('u', '', 'Moon', s); } else s.append(part); } }

// ---- where everything is
let W, H, B, wide; const sections = [...document.querySelectorAll('section')], says = sections.map(s => s.firstElementChild);
function size() { W = stage.clientWidth; H = stage.clientHeight; wide = W >= 900; B = wide ? Math.min(660, W * .45, H * .86) : Math.min(560, W * .88); const tall = wide ? .7 : .86; stage.style.setProperty('--w', B + 'px'); stage.style.setProperty('--h', B * tall + 'px'); const w = wide ? Math.min(W * .5, H * .78, 760) : W * .74, h = w * .62, p = wide ? w * .235 : W * .3; for (const [t, tw, th, round, edge] of [[pc, w, h, w * .035, w * .014], [phone, p, p * 2.06, p * .2, p * .038]]) { t.w = tw; t.h = th; t.el.style.cssText += `;--tw:${tw}px;--th:${th}px;--round:${round}px;--edge:${edge}px`; } }
const P = (x, y, s, r = 0, more = {}) => ({ x: x * W, y: y * H, z: 0, s, r, a: 0, b: 0, o: 1, ...more });
const AROUND = [[-.355, -.27, .40, -9], [.385, -.29, .36, 8], [-.40, .27, .46, 7], [.36, .27, .50, -8], [-.11, .43, .36, -5], [.135, .455, .32, 9], [.09, -.45, .30, -6], [-.13, -.455, .27, 8]], AROUND_S = [[-.27, -.31, .43, -9], [.31, -.27, .38, 9], [-.30, .29, .43, 8], [.28, .33, .46, -8], [-.02, .47, .40, -4], [.36, .15, .27, 12], [.05, -.42, .34, 5], [-.40, .13, .25, -12]];
const HEAP = [[-.13, .02, -8], [.12, -.02, 7], [-.19, .22, 5], [.18, .21, -9], [.0, .27, 11], [-.05, .13, -4], [.08, .11, 6], [-.24, .1, -13]], HEAP_S = [[-.17, -.06, -8], [.18, -.04, 7], [-.2, .13, 5], [.19, .15, -9], [0, .3, 6], [-.15, .25, -5], [.05, .05, 5], [.17, .29, -11]];
/** At the edge of the screen, with only a corner in it. */
const out = i => { const [x, y, s, r] = (wide ? AROUND : AROUND_S)[i], far = Math.max(Math.abs(x), Math.abs(y)) / (wide ? .555 : .56), [X, Y] = [x / far, y / far]; return P(X + (Math.abs(x) > Math.abs(y) ? Math.sign(x) * (wide ? .02 : .1) : 0), Y, s * .95, r * 2, { z: -40 }); };
const beat = { t: 0 };
const SCENES = [
  i => { const [x, y, s, r] = (wide ? AROUND : AROUND_S)[i]; return P(x, y, s, r, { z: (i % 3) * 34 }); },
  i => i ? out(i) : wide ? P(.2, 0, 1, 2.2, { b: -5 }) : P(0, .16, .98, 1.5),
  i => i !== 6 ? out(i) : wide ? P(-.21, 0, 1, -2.4, { b: 5 }) : P(0, .16, .98, -1.5),
  i => { const [x, y, r] = (wide ? HEAP : HEAP_S)[i]; return P(x, y + .06, wide ? .56 : .56, r); },
  (i, k) => { const at = i - 3.5 - k * 2.4; return wide ? P(at * .128 + .085, .13, .62, 0, { b: 34, z: -Math.abs(at) * 26 }) : P(at * .03, (i - 3.5) * .073 + .13, .72, 0, { a: -26, z: i * 6 }); },
  i => { const c = place(pc), f = place(phone), on = (t, x, y, s, r) => ({ x: t.x + x * t.w, y: t.y + y * t.h, z: 2, s: s * t.w / B, r, a: 0, b: 0, o: 1 });
    if (i === 0) { const A = on(c, .02, -.03, .4, -3), Z = on(f, 0, -.13, .7, -3), k = beat.k, up = Math.sin(k * Math.PI); return { ...A, x: mix(A.x, Z.x, k), y: mix(A.y, Z.y, k) - up * H * .13, s: mix(A.s, Z.s, k) * (1 + up * .5), r: mix(A.r, Z.r, k) + up * 13, z: 2 + up * 110 }; }
    return [, on(c, -.29, -.22, .29, -6), on(c, .29, -.2, .28, 7), on(c, -.27, .23, .3, 5), on(f, .01, .22, .66, 4), on(c, .3, .22, .28, -5), P(-.8, .5, .5, -30), P(.8, .5, .5, 30)][i]; },
  i => { const at = i - 3.5; return wide ? P(at * .094, .235 + at * at * .0125, .58, at * 6.5) : P(at * .093, .2 + at * at * .011, .62, at * 8); }];
const place = t => t === pc ? { ...(wide ? { x: -.1 * W, y: .13 * H } : { x: -.08 * W, y: .02 * H }), w: pc.w, h: pc.h } : { ...(wide ? { x: .29 * W, y: .16 * H } : { x: .22 * W, y: .27 * H }), w: phone.w, h: phone.h };
const ease = k => { k = clamp(k); return k * k * k * (k * (6 * k - 15) + 10); };

// ---- the hand
const mouse = { x: 0, y: 0, sx: 0, sy: 0 }; let p = 0, high = 10; addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
for (const one of papers) { let last;
  one.el.addEventListener('pointerdown', e => { if (e.button) return; if (waiting && one === papers[0]) take(); one.held = true; one.el.classList.add('held'); one.el.setPointerCapture(e.pointerId); last = { x: e.clientX, y: e.clientY, t: e.timeStamp }; one.off.vx = one.off.vy = 0; if (Math.abs(p - 3) < .5) one.top = ++high; });
  one.el.addEventListener('pointermove', e => { if (!one.held) return; const f = one.off, dx = e.clientX - last.x, dy = e.clientY - last.y, dt = Math.max(1, e.timeStamp - last.t) / 1000; f.x += dx; f.y += dy; f.vx = mix(f.vx, dx / dt, .4); f.vy = mix(f.vy, dy / dt, .4); last = { x: e.clientX, y: e.clientY, t: e.timeStamp }; });
  for (const end of ['pointerup', 'pointercancel']) one.el.addEventListener(end, () => { one.held = false; one.el.classList.remove('held'); });
}

// ---- and everything moves
let was = -1; size(); addEventListener('resize', size); const scroll = () => { let y = scrollY; for (let i = 0; i < sections.length - 1; i++) { const h = sections[i].offsetHeight; if (y < h) return i + y / h; y -= h; } return sections.length - 1; };
function scene(now) { if (now === 1) write(); else { turn++; waiting = false; if (now > 1) { before.data = START + ON; first.classList.remove('typing'); first.classList.add('on', 'taken'); } } first.classList.toggle('here', now === 1); friday.classList.toggle('lit', now === 2); stage.classList.toggle('days', now === 4); }
let went = 0; each((ms, step) => {
  p = scroll(); const i = Math.min(SCENES.length - 2, Math.floor(p)), k = ease((p - i - .3) / .5), near = Math.round(i + k), heap = clamp(1.6 - Math.abs(i + k - 3) * 2.2), hero = clamp(1 - (i + k) * 1.4); went += step;
  if (near !== was) scene(was = near); mouse.sx += (mouse.x - mouse.sx) * Math.min(1, step * 5); mouse.sy += (mouse.y - mouse.sy) * Math.min(1, step * 5);
  if (near === 5) beat.t += step; else beat.t = 0; { const c = beat.t % 6.4; beat.k = still.matches ? 1 : ease((c - 1.1) / 1.1) - ease((c - 4.3) / 1.1); }
  const n = Math.max(1, Math.ceil(step / .008)), d = step / n;
  papers.forEach((one, j) => {
    const slide = clamp((p - 3.6) / .8) - .5, a = SCENES[i](j, i === 4 ? clamp((p - 4) / .6) : slide), b = SCENES[i + 1](j, i + 1 === 4 ? 0 : slide), to = {}; for (const q of KEYS) to[q] = mix(a[q], b[q], k);
    if (!still.matches) { const t = went * (.5 + j % 3 * .13) + j * 1.7, f = .35 + hero * .65; to.x += Math.cos(t * .8) * 6 * f + mouse.sx * -(8 + j % 3 * 11) * f; to.y += Math.sin(t) * 9 * f + mouse.sy * -(6 + j % 3 * 8) * f; to.r += Math.sin(t * .7) * 1.3 * f; to.a += mouse.sy * -7 * f; to.b += mouse.sx * 9 * f; }
    if (one.held) { to.s *= 1.05; to.z += 60; } for (let q = 0; q < n; q++) one.step(to, d);
    const f = one.off; if (!one.held) { const home = (1 - heap) * 70; f.vx -= (f.x * home + f.vx * (heap * 3.2 + (1 - heap) * 13)) * Math.min(.03, step); f.vy -= (f.y * home + f.vy * (heap * 3.2 + (1 - heap) * 13)) * Math.min(.03, step); f.x += f.vx * step; f.y += f.vy * step; if (heap > .5) { const X = W * .44, Y = H * .42; if (Math.abs(one.at.x + f.x) > X && (one.at.x + f.x) * f.vx > 0) f.vx *= -.5; if (Math.abs(one.at.y + f.y) > Y && (one.at.y + f.y) * f.vy > 0) f.vy *= -.5; } }
    f.r += (clamp(f.vx / 90, -16, 16) * (one.held ? 1 : heap) + f.x / W * 30 * heap - f.r) * Math.min(1, step * 9);
    one.el.style.zIndex = near === 3 && one.top ? one.top : near === 4 ? j + 1 : near === 1 && !j || near === 2 && j === 6 || near === 5 && !j ? 9 : near === 6 ? j + 1 : 1 + (j * 3) % 8; one.draw();
  });
  for (const t of [pc, phone]) { const q = place(t), on = i === 4 ? k : i === 5 ? 1 - k : 0, to = { ...GONE, x: q.x, y: q.y + (1 - on) * H * (t === pc ? 1.05 : 1.3), z: 0, s: 1, r: (1 - on) * (t === pc ? -5 : 9), b: mouse.sx * 4, a: mouse.sy * -3 }; for (let m = 0; m < n; m++) t.step(to, d); t.el.style.visibility = t.at.y > H * .98 ? 'hidden' : 'visible'; t.el.style.zIndex = 0; t.draw(); }
  says.forEach((s, j) => { const far = i + ease((p - i - .3) / .5) - j, o = clamp(1 - Math.abs(far) * 2.6); s.style.visibility = o ? 'visible' : 'hidden'; if (o) { s.style.opacity = o; s.style.transform = `translateY(${(-far * 90).toFixed(1)}px)`; } });
});
